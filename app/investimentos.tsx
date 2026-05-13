import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ToastMessage from "../components/ToastMessage";

type TipoRendimento = "fixo" | "composto";
type MoedaInvestimento = "BRL" | "USD";

type Investimento = {
  id: string;
  nome: string;
  valorAtual: number;
  tipoRendimento: TipoRendimento;
  moeda: MoedaInvestimento;
  cotacaoDolar: number;
  rendimentoDiarioFixo: number;
  taxaDiaria: number;
  ultimaAtualizacao: string;
  ativo: boolean;
};

type Transacao = {
  id: string;
  tipo: "entrada" | "gasto" | "receita_parcial";
  descricao: string;
  categoria: string;
  valor: number;
  data: string;
  origem?: "manual" | "calculadora" | "rendimento_diario" | "investimento";
  status?: "parcial" | "confirmada";
};

type ToastType = "success" | "error" | "info" | "expense";

const INVESTIMENTOS_KEY = "@orby:investimentos";
const FINANCAS_KEY = "@orby:financas";

export default function Investimentos() {
  const router = useRouter();

  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);

  const [nome, setNome] = useState("");
  const [valorAtual, setValorAtual] = useState("");
  const [tipoRendimento, setTipoRendimento] = useState<TipoRendimento>("fixo");

  const [moeda, setMoeda] = useState<MoedaInvestimento>("BRL");
  const [cotacaoDolar, setCotacaoDolar] = useState("");

  const [rendimentoDiarioFixo, setRendimentoDiarioFixo] = useState("");
  const [taxaDiaria, setTaxaDiaria] = useState("");

  const [ativo, setAtivo] = useState(true);
  const [idEditando, setIdEditando] = useState<string | null>(null);

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  function obterDataHoje() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
  }

  function criarDataLocal(data: string) {
    const [ano, mes, dia] = data.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
  }

  function calcularDiasCorridos(dataInicial: string) {
    if (!dataInicial) return 0;

    const inicio = criarDataLocal(dataInicial);
    const hoje = criarDataLocal(obterDataHoje());

    const diferenca = hoje.getTime() - inicio.getTime();

    return Math.floor(diferenca / (1000 * 60 * 60 * 24));
  }

  function calcularDiasUteis(dataInicial: string) {
    if (!dataInicial) return 0;

    const inicio = criarDataLocal(dataInicial);
    const hoje = criarDataLocal(obterDataHoje());

    let diasUteis = 0;
    const dataAtual = new Date(inicio);

    dataAtual.setDate(dataAtual.getDate() + 1);

    while (dataAtual <= hoje) {
      const diaSemana = dataAtual.getDay();

      const ehDomingo = diaSemana === 0;
      const ehSabado = diaSemana === 6;

      if (!ehDomingo && !ehSabado) {
        diasUteis++;
      }

      dataAtual.setDate(dataAtual.getDate() + 1);
    }

    return diasUteis;
  }

  function calcularDiasPassados(dataInicial: string, tipo: TipoRendimento) {
    if (tipo === "composto") {
      return calcularDiasUteis(dataInicial);
    }

    return calcularDiasCorridos(dataInicial);
  }

  function converterValor(texto: string) {
    const normalizado = texto
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "")
      .trim();

    return Number(normalizado);
  }

  function formatarNumero(valor: number) {
    return String(Number(valor.toFixed(6))).replace(".", ",");
  }

  function formatarMoedaBRL(valor: number) {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function formatarMoedaUSD(valor: number) {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "USD",
    });
  }

  function formatarMoedaInvestimento(
    valor: number,
    moedaAtual: MoedaInvestimento,
  ) {
    if (moedaAtual === "USD") {
      return formatarMoedaUSD(valor);
    }

    return formatarMoedaBRL(valor);
  }

  function formatarData(data: string) {
    if (!data) return "Não definida";

    return criarDataLocal(data).toLocaleDateString("pt-BR");
  }

  function converterParaReal(
    valor: number,
    moedaAtual: MoedaInvestimento,
    cotacao: number,
  ) {
    if (moedaAtual === "USD") {
      return valor * cotacao;
    }

    return valor;
  }

  function calcularRendimento(
    valorBase: number,
    dias: number,
    tipo: TipoRendimento,
    rendimentoFixo: number,
    taxa: number,
  ) {
    if (dias <= 0) {
      return {
        rendimentoTotal: 0,
        valorFinal: valorBase,
      };
    }

    if (tipo === "fixo") {
      const rendimentoTotal = rendimentoFixo * dias;
      const valorFinal = valorBase + rendimentoTotal;

      return {
        rendimentoTotal,
        valorFinal,
      };
    }

    const valorFinal = valorBase * Math.pow(1 + taxa / 100, dias);
    const rendimentoTotal = valorFinal - valorBase;

    return {
      rendimentoTotal,
      valorFinal,
    };
  }

  async function salvarListaInvestimentos(novaLista: Investimento[]) {
    await AsyncStorage.setItem(INVESTIMENTOS_KEY, JSON.stringify(novaLista));
    setInvestimentos(novaLista);
  }

  async function carregarInvestimentos() {
    try {
      const dados = await AsyncStorage.getItem(INVESTIMENTOS_KEY);

      if (!dados) {
        setInvestimentos([]);
        return;
      }

      const conteudo = JSON.parse(dados);

      if (Array.isArray(conteudo)) {
        setInvestimentos(conteudo);
        return;
      }

      const investimentoAntigo: Investimento = {
        id: Date.now().toString(),
        nome: "Investimento antigo",
        valorAtual: conteudo.valorAtual || 0,
        tipoRendimento: conteudo.tipoRendimento || "fixo",
        moeda: conteudo.moeda || "BRL",
        cotacaoDolar: conteudo.cotacaoDolar || 0,
        rendimentoDiarioFixo: conteudo.rendimentoDiarioFixo || 0,
        taxaDiaria: conteudo.taxaDiaria || 0,
        ultimaAtualizacao: conteudo.ultimaAtualizacao || obterDataHoje(),
        ativo: conteudo.ativo ?? true,
      };

      await salvarListaInvestimentos([investimentoAntigo]);
    } catch (error) {
      console.log("Erro ao carregar investimentos:", error);
      mostrarToast("Erro ao carregar investimentos.", "error");
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarInvestimentos();
    }, []),
  );

  function limparFormulario() {
    setNome("");
    setValorAtual("");
    setTipoRendimento("fixo");
    setMoeda("BRL");
    setCotacaoDolar("");
    setRendimentoDiarioFixo("");
    setTaxaDiaria("");
    setAtivo(true);
    setIdEditando(null);
  }

  async function salvarInvestimento() {
    try {
      const nomeTratado = nome.trim();
      const valorAtualNumerico = converterValor(valorAtual);
      const rendimentoFixoNumerico = converterValor(rendimentoDiarioFixo);
      const taxaDiariaNumerica = converterValor(taxaDiaria);
      const cotacaoDolarNumerica = converterValor(cotacaoDolar);

      if (!nomeTratado) {
        mostrarToast("Digite um nome para o investimento.", "error");
        return;
      }

      if (isNaN(valorAtualNumerico) || valorAtualNumerico < 0) {
        mostrarToast("Digite um valor atual válido.", "error");
        return;
      }

      if (
        tipoRendimento === "fixo" &&
        (isNaN(rendimentoFixoNumerico) || rendimentoFixoNumerico < 0)
      ) {
        mostrarToast("Digite um rendimento fixo válido.", "error");
        return;
      }

      if (
        tipoRendimento === "fixo" &&
        moeda === "USD" &&
        (isNaN(cotacaoDolarNumerica) || cotacaoDolarNumerica <= 0)
      ) {
        mostrarToast("Digite uma cotação do dólar válida.", "error");
        return;
      }

      if (
        tipoRendimento === "composto" &&
        (isNaN(taxaDiariaNumerica) || taxaDiariaNumerica < 0)
      ) {
        mostrarToast("Digite uma taxa diária válida.", "error");
        return;
      }

      const investimentoExistente = investimentos.find(
        (item) => item.id === idEditando,
      );

      const novoInvestimento: Investimento = {
        id: idEditando || Date.now().toString(),
        nome: nomeTratado,
        valorAtual: valorAtualNumerico,
        tipoRendimento,
        moeda: tipoRendimento === "composto" ? "BRL" : moeda,
        cotacaoDolar:
          tipoRendimento === "fixo" && moeda === "USD"
            ? cotacaoDolarNumerica
            : 0,
        rendimentoDiarioFixo: isNaN(rendimentoFixoNumerico)
          ? 0
          : rendimentoFixoNumerico,
        taxaDiaria: isNaN(taxaDiariaNumerica) ? 0 : taxaDiariaNumerica,
        ultimaAtualizacao:
          investimentoExistente?.ultimaAtualizacao || obterDataHoje(),
        ativo,
      };

      let novaLista: Investimento[];

      if (idEditando) {
        novaLista = investimentos.map((item) =>
          item.id === idEditando ? novoInvestimento : item,
        );
      } else {
        novaLista = [novoInvestimento, ...investimentos];
      }

      await salvarListaInvestimentos(novaLista);
      limparFormulario();

      mostrarToast(
        idEditando
          ? "Investimento atualizado com sucesso!"
          : "Investimento cadastrado com sucesso!",
        "success",
      );
    } catch (error) {
      console.log("Erro ao salvar investimento:", error);
      mostrarToast("Erro ao salvar investimento.", "error");
    }
  }

  function editarInvestimento(item: Investimento) {
    setIdEditando(item.id);
    setNome(item.nome);
    setValorAtual(formatarNumero(item.valorAtual));
    setTipoRendimento(item.tipoRendimento);
    setMoeda(item.moeda);
    setCotacaoDolar(
      item.cotacaoDolar > 0 ? formatarNumero(item.cotacaoDolar) : "",
    );
    setRendimentoDiarioFixo(
      item.rendimentoDiarioFixo > 0
        ? formatarNumero(item.rendimentoDiarioFixo)
        : "",
    );
    setTaxaDiaria(item.taxaDiaria > 0 ? formatarNumero(item.taxaDiaria) : "");
    setAtivo(item.ativo);

    mostrarToast("Editando investimento selecionado.", "info");
  }

  function excluirInvestimento(id: string) {
    Alert.alert(
      "Excluir investimento",
      "Deseja remover este investimento da sua carteira?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            const novaLista = investimentos.filter((item) => item.id !== id);
            await salvarListaInvestimentos(novaLista);

            if (idEditando === id) {
              limparFormulario();
            }

            mostrarToast("Investimento removido.", "success");
          },
        },
      ],
    );
  }

  async function adicionarRendimentoNasFinancas(
    investimento: Investimento,
    valorOriginal: number,
    valorEmReal: number,
    dias: number,
  ) {
    const dados = await AsyncStorage.getItem(FINANCAS_KEY);
    const transacoes: Transacao[] = dados ? JSON.parse(dados) : [];

    let descricao = "";

    if (investimento.tipoRendimento === "fixo") {
      if (investimento.moeda === "USD") {
        descricao =
          dias === 1
            ? `${investimento.nome} - rendimento em dólar convertido`
            : `${investimento.nome} - rendimento de ${dias} dias em dólar convertido`;
      } else {
        descricao =
          dias === 1
            ? `${investimento.nome} - rendimento fixo diário`
            : `${investimento.nome} - rendimento fixo de ${dias} dias`;
      }
    } else {
      descricao =
        dias === 1
          ? `${investimento.nome} - juros compostos diário`
          : `${investimento.nome} - juros compostos de ${dias} dias úteis`;
    }

    const novaTransacao: Transacao = {
      id: Date.now().toString(),
      tipo: "receita_parcial",
      descricao,
      categoria: "Investimentos",
      valor: valorEmReal,
      data: new Date().toISOString(),
      origem: "investimento",
      status: "parcial",
    };

    const novaLista = [novaTransacao, ...transacoes];

    await AsyncStorage.setItem(FINANCAS_KEY, JSON.stringify(novaLista));

    console.log("Rendimento original:", valorOriginal);
    console.log("Rendimento lançado como receita parcial:", valorEmReal);
  }

  async function atualizarInvestimento(item: Investimento) {
    try {
      if (!item.ativo) {
        mostrarToast("Este investimento está desativado.", "info");
        return;
      }

      const diasPassados = calcularDiasPassados(
        item.ultimaAtualizacao,
        item.tipoRendimento,
      );

      if (diasPassados <= 0) {
        mostrarToast(`Nenhum rendimento novo para ${item.nome}.`, "info");
        return;
      }

      const { rendimentoTotal, valorFinal } = calcularRendimento(
        item.valorAtual,
        diasPassados,
        item.tipoRendimento,
        item.rendimentoDiarioFixo,
        item.taxaDiaria,
      );

      if (rendimentoTotal <= 0) {
        mostrarToast(`Nenhum rendimento positivo para ${item.nome}.`, "info");
        return;
      }

      const rendimentoEmReal = converterParaReal(
        rendimentoTotal,
        item.moeda,
        item.cotacaoDolar,
      );

      const investimentoAtualizado: Investimento = {
        ...item,
        valorAtual: valorFinal,
        ultimaAtualizacao: obterDataHoje(),
      };

      const novaLista = investimentos.map((investimento) =>
        investimento.id === item.id ? investimentoAtualizado : investimento,
      );

      await adicionarRendimentoNasFinancas(
        item,
        rendimentoTotal,
        rendimentoEmReal,
        diasPassados,
      );

      await salvarListaInvestimentos(novaLista);

      mostrarToast(
        `${item.nome}: ${formatarMoedaBRL(
          rendimentoEmReal,
        )} lançado como receita parcial.`,
        "success",
      );
    } catch (error) {
      console.log("Erro ao atualizar investimento:", error);
      mostrarToast("Erro ao atualizar investimento.", "error");
    }
  }

  async function atualizarTodosInvestimentos() {
    if (investimentos.length === 0) {
      mostrarToast("Nenhum investimento cadastrado.", "info");
      return;
    }

    for (const item of investimentos) {
      await atualizarInvestimento(item);
    }
  }

  const valorTotalCarteiraBRL = investimentos.reduce((total, item) => {
    return (
      total +
      converterParaReal(item.valorAtual, item.moeda, item.cotacaoDolar || 0)
    );
  }, 0);

  const valorAtualNumerico = converterValor(valorAtual);
  const rendimentoFixoNumerico = converterValor(rendimentoDiarioFixo);
  const taxaDiariaNumerica = converterValor(taxaDiaria);
  const cotacaoDolarNumerica = converterValor(cotacaoDolar);

  const moedaDaSimulacao = tipoRendimento === "composto" ? "BRL" : moeda;

  const simulacaoFormulario = calcularRendimento(
    isNaN(valorAtualNumerico) ? 0 : valorAtualNumerico,
    1,
    tipoRendimento,
    isNaN(rendimentoFixoNumerico) ? 0 : rendimentoFixoNumerico,
    isNaN(taxaDiariaNumerica) ? 0 : taxaDiariaNumerica,
  );

  const rendimentoSimuladoEmReal = converterParaReal(
    simulacaoFormulario.rendimentoTotal,
    moedaDaSimulacao,
    isNaN(cotacaoDolarNumerica) ? 0 : cotacaoDolarNumerica,
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ToastMessage
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onHide={() => setToastVisible(false)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Investimentos</Text>

        <Text style={styles.subtitle}>
          Cadastre vários investimentos e acompanhe rendimentos fixos, em dólar
          ou em juros compostos.
        </Text>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total estimado da carteira</Text>
          <Text style={styles.summaryValue}>
            {formatarMoedaBRL(valorTotalCarteiraBRL)}
          </Text>

          <Text style={styles.summaryHint}>
            Valores em dólar são convertidos pela cotação cadastrada.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Meus investimentos</Text>

        {investimentos.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📈</Text>
            <Text style={styles.emptyTitle}>
              Nenhum investimento cadastrado
            </Text>
            <Text style={styles.emptyText}>
              Cadastre seu primeiro investimento abaixo.
            </Text>
          </View>
        ) : (
          investimentos.map((item) => {
            const diasPendentes = calcularDiasPassados(
              item.ultimaAtualizacao,
              item.tipoRendimento,
            );

            const simulacao = calcularRendimento(
              item.valorAtual,
              diasPendentes,
              item.tipoRendimento,
              item.rendimentoDiarioFixo,
              item.taxaDiaria,
            );

            const rendimentoPendenteBRL = converterParaReal(
              simulacao.rendimentoTotal,
              item.moeda,
              item.cotacaoDolar || 0,
            );

            const valorAtualBRL = converterParaReal(
              item.valorAtual,
              item.moeda,
              item.cotacaoDolar || 0,
            );

            return (
              <View key={item.id} style={styles.investmentCard}>
                <View style={styles.investmentHeader}>
                  <View style={styles.investmentTitleBox}>
                    <Text style={styles.investmentName}>{item.nome}</Text>
                    <Text style={styles.investmentType}>
                      {item.tipoRendimento === "fixo"
                        ? "Fixo por dia"
                        : "Juros compostos"}{" "}
                      • {item.moeda === "BRL" ? "Real" : "Dólar"}
                    </Text>
                  </View>

                  <Text style={styles.statusText}>
                    {item.ativo ? "Ativo" : "Pausado"}
                  </Text>
                </View>

                <View style={styles.investmentInfoBox}>
                  <Text style={styles.investmentText}>
                    Valor atual:{" "}
                    {formatarMoedaInvestimento(item.valorAtual, item.moeda)}
                  </Text>

                  {item.moeda === "USD" && (
                    <Text style={styles.investmentText}>
                      Em real: {formatarMoedaBRL(valorAtualBRL)}
                    </Text>
                  )}

                  {item.tipoRendimento === "fixo" ? (
                    <Text style={styles.investmentText}>
                      Rendimento por dia:{" "}
                      {formatarMoedaInvestimento(
                        item.rendimentoDiarioFixo,
                        item.moeda,
                      )}
                    </Text>
                  ) : (
                    <Text style={styles.investmentText}>
                      Taxa ao dia útil: {formatarNumero(item.taxaDiaria)}%
                    </Text>
                  )}

                  {item.moeda === "USD" && (
                    <Text style={styles.investmentText}>
                      Cotação: {formatarMoedaBRL(item.cotacaoDolar)}
                    </Text>
                  )}

                  <Text style={styles.investmentText}>
                    Última atualização: {formatarData(item.ultimaAtualizacao)}
                  </Text>

                  <Text style={styles.investmentText}>
                    {item.tipoRendimento === "composto"
                      ? `Dias úteis pendentes: ${diasPendentes}`
                      : `Dias pendentes: ${diasPendentes}`}
                  </Text>

                  <Text style={styles.pendingText}>
                    Pendente: {formatarMoedaBRL(rendimentoPendenteBRL)}
                  </Text>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => atualizarInvestimento(item)}
                  >
                    <Text style={styles.smallButtonText}>Atualizar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallButtonSecondary}
                    onPress={() => editarInvestimento(item)}
                  >
                    <Text style={styles.smallButtonSecondaryText}>Editar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallButtonDanger}
                    onPress={() => excluirInvestimento(item.id)}
                  >
                    <Text style={styles.smallButtonDangerText}>Excluir</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {investimentos.length > 0 && (
          <TouchableOpacity
            style={styles.updateAllButton}
            onPress={atualizarTodosInvestimentos}
          >
            <Text style={styles.updateAllButtonText}>
              Atualizar todos os investimentos
            </Text>
          </TouchableOpacity>
        )}

        <Text style={styles.sectionTitle}>
          {idEditando ? "Editar investimento" : "Novo investimento"}
        </Text>

        <View style={styles.formCard}>
          <Text style={styles.inputLabel}>Nome do investimento</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Dólar fixo, CDB, CDI..."
            placeholderTextColor="#64748B"
            value={nome}
            onChangeText={setNome}
          />

          <Text style={styles.inputLabel}>Valor atual investido</Text>
          <TextInput
            style={styles.input}
            placeholder={
              moedaDaSimulacao === "USD" ? "Ex: 100,00" : "Ex: 1000,00"
            }
            placeholderTextColor="#64748B"
            keyboardType="decimal-pad"
            value={valorAtual}
            onChangeText={setValorAtual}
          />

          <Text style={styles.inputLabel}>Tipo de rendimento</Text>

          <View style={styles.typeButtons}>
            <TouchableOpacity
              style={[
                styles.typeButton,
                tipoRendimento === "fixo" && styles.typeButtonActive,
              ]}
              onPress={() => setTipoRendimento("fixo")}
            >
              <Text
                style={[
                  styles.typeButtonTitle,
                  tipoRendimento === "fixo" && styles.typeButtonTextActive,
                ]}
              >
                Fixo
              </Text>
              <Text
                style={[
                  styles.typeButtonText,
                  tipoRendimento === "fixo" && styles.typeButtonTextActive,
                ]}
              >
                Valor por dia
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeButton,
                tipoRendimento === "composto" && styles.typeButtonActive,
              ]}
              onPress={() => {
                setTipoRendimento("composto");
                setMoeda("BRL");
              }}
            >
              <Text
                style={[
                  styles.typeButtonTitle,
                  tipoRendimento === "composto" && styles.typeButtonTextActive,
                ]}
              >
                Compostos
              </Text>
              <Text
                style={[
                  styles.typeButtonText,
                  tipoRendimento === "composto" && styles.typeButtonTextActive,
                ]}
              >
                % ao dia útil
              </Text>
            </TouchableOpacity>
          </View>

          {tipoRendimento === "fixo" && (
            <>
              <Text style={styles.inputLabel}>Moeda</Text>

              <View style={styles.currencyButtons}>
                <TouchableOpacity
                  style={[
                    styles.currencyButton,
                    moeda === "BRL" && styles.currencyButtonActive,
                  ]}
                  onPress={() => setMoeda("BRL")}
                >
                  <Text
                    style={[
                      styles.currencyButtonText,
                      moeda === "BRL" && styles.currencyButtonTextActive,
                    ]}
                  >
                    Real R$
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.currencyButton,
                    moeda === "USD" && styles.currencyButtonActive,
                  ]}
                  onPress={() => setMoeda("USD")}
                >
                  <Text
                    style={[
                      styles.currencyButtonText,
                      moeda === "USD" && styles.currencyButtonTextActive,
                    ]}
                  >
                    Dólar US$
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>
                Rendimento fixo por dia {moeda === "USD" ? "(US$)" : "(R$)"}
              </Text>
              <TextInput
                style={styles.input}
                placeholder={moeda === "USD" ? "Ex: 1,00" : "Ex: 2,50"}
                placeholderTextColor="#64748B"
                keyboardType="decimal-pad"
                value={rendimentoDiarioFixo}
                onChangeText={setRendimentoDiarioFixo}
              />

              {moeda === "USD" && (
                <>
                  <Text style={styles.inputLabel}>Cotação do dólar</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 5,20"
                    placeholderTextColor="#64748B"
                    keyboardType="decimal-pad"
                    value={cotacaoDolar}
                    onChangeText={setCotacaoDolar}
                  />
                </>
              )}
            </>
          )}

          {tipoRendimento === "composto" && (
            <>
              <Text style={styles.inputLabel}>
                Taxa de rendimento ao dia (%)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 0,05"
                placeholderTextColor="#64748B"
                keyboardType="decimal-pad"
                value={taxaDiaria}
                onChangeText={setTaxaDiaria}
              />
            </>
          )}

          <TouchableOpacity
            style={[styles.toggleButton, ativo && styles.toggleButtonActive]}
            onPress={() => setAtivo((atual) => !atual)}
          >
            <Text
              style={[
                styles.toggleButtonText,
                ativo && styles.toggleButtonTextActive,
              ]}
            >
              {ativo ? "Investimento ativo" : "Investimento pausado"}
            </Text>
          </TouchableOpacity>

          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>Prévia de 1 dia</Text>
            <Text style={styles.previewText}>
              Rendimento estimado:{" "}
              {formatarMoedaBRL(rendimentoSimuladoEmReal || 0)}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.saveButton}
            onPress={salvarInvestimento}
          >
            <Text style={styles.saveButtonText}>
              {idEditando ? "Salvar edição" : "Cadastrar investimento"}
            </Text>
          </TouchableOpacity>

          {idEditando && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={limparFormulario}
            >
              <Text style={styles.cancelButtonText}>Cancelar edição</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Como funciona?</Text>

          <Text style={styles.infoText}>
            Você pode cadastrar vários investimentos. O modo fixo soma um valor
            por dia. O modo juros compostos aplica uma porcentagem sobre o saldo
            atualizado e considera apenas dias úteis.
          </Text>

          <Text style={styles.infoWarning}>
            O Orby não consulta banco nem corretora. Os valores são uma
            organização manual baseada nos dados que você informar.
          </Text>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  scroll: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 170,
  },

  backButton: {
    alignSelf: "flex-start",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 18,
  },

  backButtonText: {
    color: "#38BDF8",
    fontSize: 15,
    fontWeight: "bold",
  },

  title: {
    color: "#FFFFFF",
    fontSize: 36,
    fontWeight: "bold",
  },

  subtitle: {
    color: "#94A3B8",
    fontSize: 16,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 24,
  },

  summaryCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 24,
    padding: 22,
    marginBottom: 24,
  },

  summaryLabel: {
    color: "#94A3B8",
    fontSize: 14,
  },

  summaryValue: {
    color: "#22C55E",
    fontSize: 34,
    fontWeight: "bold",
    marginTop: 8,
  },

  summaryHint: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 18,
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    marginBottom: 24,
  },

  emptyIcon: {
    fontSize: 34,
    marginBottom: 10,
  },

  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  emptyText: {
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 8,
  },

  investmentCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },

  investmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },

  investmentTitleBox: {
    flex: 1,
  },

  investmentName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  investmentType: {
    color: "#94A3B8",
    marginTop: 4,
    fontSize: 13,
  },

  statusText: {
    color: "#86EFAC",
    fontWeight: "bold",
    fontSize: 13,
  },

  investmentInfoBox: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },

  investmentText: {
    color: "#CBD5E1",
    fontSize: 13,
  },

  pendingText: {
    color: "#38BDF8",
    fontWeight: "bold",
    marginTop: 6,
  },

  cardActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },

  smallButton: {
    flex: 1,
    backgroundColor: "#22C55E",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },

  smallButtonText: {
    color: "#052E16",
    fontWeight: "bold",
    fontSize: 12,
  },

  smallButtonSecondary: {
    flex: 1,
    backgroundColor: "#334155",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },

  smallButtonSecondaryText: {
    color: "#CBD5E1",
    fontWeight: "bold",
    fontSize: 12,
  },

  smallButtonDanger: {
    flex: 1,
    backgroundColor: "#7F1D1D",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },

  smallButtonDangerText: {
    color: "#FECACA",
    fontWeight: "bold",
    fontSize: 12,
  },

  updateAllButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 28,
  },

  updateAllButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
    fontSize: 15,
  },

  formCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
  },

  inputLabel: {
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#0F172A",
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 15,
    marginBottom: 14,
    fontSize: 15,
  },

  typeButtons: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },

  typeButton: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 14,
  },

  typeButtonActive: {
    backgroundColor: "#38BDF8",
    borderColor: "#38BDF8",
  },

  typeButtonTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 4,
  },

  typeButtonText: {
    color: "#94A3B8",
    fontSize: 12,
  },

  typeButtonTextActive: {
    color: "#0F172A",
  },

  currencyButtons: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },

  currencyButton: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },

  currencyButtonActive: {
    backgroundColor: "#22C55E",
    borderColor: "#22C55E",
  },

  currencyButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  currencyButtonTextActive: {
    color: "#052E16",
  },

  toggleButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 12,
  },

  toggleButtonActive: {
    backgroundColor: "#052E16",
    borderColor: "#22C55E",
  },

  toggleButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  toggleButtonTextActive: {
    color: "#86EFAC",
  },

  previewCard: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },

  previewTitle: {
    color: "#FFFFFF",
    fontWeight: "bold",
    marginBottom: 6,
  },

  previewText: {
    color: "#94A3B8",
  },

  saveButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },

  saveButtonText: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "bold",
  },

  cancelButton: {
    backgroundColor: "#334155",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },

  cancelButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  infoCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
  },

  infoTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 8,
  },

  infoText: {
    color: "#94A3B8",
    lineHeight: 20,
    marginBottom: 10,
  },

  infoWarning: {
    color: "#FBBF24",
    lineHeight: 20,
    marginTop: 4,
    fontSize: 13,
  },

  bottomSpace: {
    height: 80,
  },
});
