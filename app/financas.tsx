import ToastMessage from "../components/ToastMessage";
import { useCallback, useState } from "react";
import {
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  View,
  DimensionValue,
  ScrollView,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";

type StatusReceita = "realizada" | "parcial";

type TipoTransacao = "entrada" | "gasto" | "receita_parcial";

type Transacao = {
  id: string;
  tipo: TipoTransacao;
  descricao: string;
  categoria: string;
  valor: number;
  data: string;
  origem?:
    | "manual"
    | "calculadora"
    | "rendimento_diario"
    | "resgate_investimento"
    | "investimento";
  status?: StatusReceita;
};

type ToastType = "success" | "error" | "info" | "expense";

const FINANCAS_KEY = "@orby:financas";

export default function Financas() {
  const router = useRouter();

  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [valor, setValor] = useState("");

  const [mesSelecionado, setMesSelecionado] = useState(new Date());

  const [modoEdicao, setModoEdicao] = useState(false);
  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [tipoEditando, setTipoEditando] = useState<TipoTransacao>("gasto");

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  function criarDataLocal(dataISO: string) {
    return new Date(dataISO);
  }

  function ordenarTransacoes(lista: Transacao[]) {
    return [...lista].sort((a, b) => {
      return criarDataLocal(b.data).getTime() - criarDataLocal(a.data).getTime();
    });
  }

  function transacaoEhReceitaParcial(item: Transacao) {
    return item.tipo === "receita_parcial" || item.status === "parcial";
  }

  async function carregarTransacoes() {
    try {
      const dados = await AsyncStorage.getItem(FINANCAS_KEY);
      const lista: Transacao[] = dados ? JSON.parse(dados) : [];

      setTransacoes(ordenarTransacoes(lista));
    } catch (error) {
      console.log("Erro ao carregar transações:", error);
      mostrarToast("Erro ao carregar finanças.", "error");
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarTransacoes();
    }, [])
  );

  async function salvarTransacoes(novaLista: Transacao[]) {
    try {
      const listaOrdenada = ordenarTransacoes(novaLista);

      await AsyncStorage.setItem(FINANCAS_KEY, JSON.stringify(listaOrdenada));

      setTransacoes(listaOrdenada);
    } catch (error) {
      console.log("Erro ao salvar transações:", error);
      mostrarToast("Erro ao salvar transação.", "error");
    }
  }

  function limparFormulario() {
    setDescricao("");
    setCategoria("");
    setValor("");
    setModoEdicao(false);
    setIdEditando(null);
    setTipoEditando("gasto");
  }

  function converterValorDigitado(texto: string) {
    const valorNormalizado = texto
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "")
      .trim();

    return Number(valorNormalizado);
  }

  async function adicionarTransacao(tipo: "entrada" | "gasto") {
    if (!descricao.trim() || !valor.trim()) {
      mostrarToast("Preencha descrição e valor.", "error");
      return;
    }

    const valorNumerico = converterValorDigitado(valor);

    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      mostrarToast("Digite um valor válido.", "error");
      return;
    }

    const novaTransacao: Transacao = {
      id: Date.now().toString(),
      tipo,
      descricao: descricao.trim(),
      categoria: categoria.trim() || "Geral",
      valor: valorNumerico,
      data: new Date().toISOString(),
      origem: "manual",
      status: "realizada",
    };

    const novaLista = [novaTransacao, ...transacoes];

    await salvarTransacoes(novaLista);
    limparFormulario();

    mostrarToast(
      tipo === "entrada"
        ? "Entrada adicionada com sucesso!"
        : "Gasto adicionado com sucesso!",
      tipo === "entrada" ? "success" : "expense"
    );
  }

  function iniciarEdicao(item: Transacao) {
    if (transacaoEhReceitaParcial(item)) {
      mostrarToast(
        "Receitas parciais devem ser resgatadas antes de editar.",
        "info"
      );
      return;
    }

    setModoEdicao(true);
    setIdEditando(item.id);
    setTipoEditando(item.tipo);
    setDescricao(item.descricao);
    setCategoria(item.categoria);
    setValor(String(item.valor).replace(".", ","));

    mostrarToast("Editando transação selecionada.", "info");
  }

  async function salvarEdicao() {
    if (!idEditando) {
      mostrarToast("Nenhuma transação selecionada.", "error");
      return;
    }

    if (!descricao.trim() || !valor.trim()) {
      mostrarToast("Preencha descrição e valor.", "error");
      return;
    }

    const valorNumerico = converterValorDigitado(valor);

    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      mostrarToast("Digite um valor válido.", "error");
      return;
    }

    const novaLista = transacoes.map((item) =>
      item.id === idEditando
        ? {
            ...item,
            tipo: tipoEditando,
            descricao: descricao.trim(),
            categoria: categoria.trim() || "Geral",
            valor: valorNumerico,
          }
        : item
    );

    await salvarTransacoes(novaLista);
    limparFormulario();

    mostrarToast("Transação atualizada com sucesso!", "success");
  }

  function excluirTransacao(id: string) {
    Alert.alert("Excluir registro", "Deseja excluir esta transação?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          const novaLista = transacoes.filter((item) => item.id !== id);
          await salvarTransacoes(novaLista);

          if (idEditando === id) {
            limparFormulario();
          }

          mostrarToast("Transação excluída com sucesso.", "success");
        },
      },
    ]);
  }

  async function transformarParcialEmEntradaReal(item: Transacao) {
    Alert.alert(
      "Resgatar receita parcial",
      "Deseja transformar esta receita parcial em uma entrada real no saldo disponível?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Resgatar",
          onPress: async () => {
            const novaLista = transacoes.map((transacao) =>
              transacao.id === item.id
                ? {
                    ...transacao,
                    tipo: "entrada" as const,
                    descricao: `${transacao.descricao} - resgatado`,
                    origem: "resgate_investimento" as const,
                    status: "realizada" as const,
                  }
                : transacao
            );

            await salvarTransacoes(novaLista);
            mostrarToast("Receita parcial virou entrada real.", "success");
          },
        },
      ]
    );
  }

  function transacaoEhDoMes(item: Transacao) {
    const dataTransacao = criarDataLocal(item.data);

    return (
      dataTransacao.getMonth() === mesSelecionado.getMonth() &&
      dataTransacao.getFullYear() === mesSelecionado.getFullYear()
    );
  }

  const transacoesDoMes = transacoes.filter(transacaoEhDoMes);

  const entradasReais = transacoesDoMes
    .filter((item) => item.tipo === "entrada" && !transacaoEhReceitaParcial(item))
    .reduce((total, item) => total + item.valor, 0);

  const receitasParciais = transacoesDoMes
    .filter((item) => transacaoEhReceitaParcial(item))
    .reduce((total, item) => total + item.valor, 0);

  const gastos = transacoesDoMes
    .filter((item) => item.tipo === "gasto")
    .reduce((total, item) => total + item.valor, 0);

  const saldo = entradasReais - gastos;

  const totalTransacoesMes = transacoesDoMes.length;

  function formatarMoeda(valor: number) {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function formatarMes(data: Date) {
    return data.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    });
  }

  function mudarMes(quantidade: number) {
    const novaData = new Date(mesSelecionado);
    novaData.setMonth(novaData.getMonth() + quantidade);
    setMesSelecionado(novaData);
  }

  function irParaMesAtual() {
    setMesSelecionado(new Date());
  }

  function gastosPorCategoria() {
    const gastosLista = transacoesDoMes.filter((item) => item.tipo === "gasto");

    const resumo: { [key: string]: number } = {};

    gastosLista.forEach((item) => {
      resumo[item.categoria] = (resumo[item.categoria] || 0) + item.valor;
    });

    return Object.entries(resumo)
      .map(([categoria, total]) => ({
        categoria,
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }

  const categorias = gastosPorCategoria();

  const maiorGasto =
    categorias.length > 0
      ? Math.max(...categorias.map((item) => item.total))
      : 0;

  const gastosDoMes = transacoesDoMes.filter((item) => item.tipo === "gasto");

  const maiorTransacaoGasto =
    gastosDoMes.length > 0
      ? gastosDoMes.reduce((maior, atual) =>
          atual.valor > maior.valor ? atual : maior
        )
      : null;

  const categoriaMaisGastou = categorias.length > 0 ? categorias[0] : null;

  const mediaGastos = gastosDoMes.length > 0 ? gastos / gastosDoMes.length : 0;

  const mediaTransacoes =
    totalTransacoesMes > 0
      ? (entradasReais + receitasParciais + gastos) / totalTransacoesMes
      : 0;

  function mensagemAnaliseMensal() {
    if (totalTransacoesMes === 0) {
      return "Você ainda não possui movimentações neste mês.";
    }

    if (receitasParciais > 0 && saldo > 0) {
      return "Seu saldo disponível está positivo e você também possui receitas parciais de investimentos.";
    }

    if (receitasParciais > 0 && saldo <= 0) {
      return "Você possui receitas parciais de investimentos, mas seu saldo disponível precisa de atenção.";
    }

    if (saldo > 0 && gastos === 0) {
      return "Seu mês está positivo e ainda não há gastos registrados.";
    }

    if (saldo > 0) {
      return "Seu saldo disponível está positivo este mês. Continue acompanhando seus gastos.";
    }

    if (saldo === 0) {
      return "Seu saldo disponível está zerado neste mês. Fique atento às próximas movimentações.";
    }

    return "Seu saldo disponível está negativo neste mês. Vale revisar os maiores gastos.";
  }

  function renderHeader() {
    return (
      <View>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Finanças</Text>

        <Text style={styles.subtitle}>
          Controle entradas, gastos, receitas parciais e acompanhe seu saldo
          mensal.
        </Text>

        <View style={styles.monthCard}>
          <Text style={styles.monthLabel}>Período selecionado</Text>

          <Text style={styles.monthText}>{formatarMes(mesSelecionado)}</Text>

          <View style={styles.monthActions}>
            <TouchableOpacity
              style={styles.monthButton}
              onPress={() => mudarMes(-1)}
            >
              <Text style={styles.monthButtonText}>← Mês anterior</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.monthButton}
              onPress={() => mudarMes(1)}
            >
              <Text style={styles.monthButtonText}>Próximo →</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.currentMonthButton}
            onPress={irParaMesAtual}
          >
            <Text style={styles.currentMonthButtonText}>
              Voltar para mês atual
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.resumo}>
          <Text style={styles.label}>Saldo disponível do mês</Text>

          <Text style={[styles.saldo, saldo < 0 && styles.saldoNegativo]}>
            {formatarMoeda(saldo)}
          </Text>

          <View style={styles.resumoLinha}>
            <Text style={styles.entrada}>
              Entradas reais: {formatarMoeda(entradasReais)}
            </Text>

            <Text style={styles.partialIncomeText}>
              Receitas parciais: {formatarMoeda(receitasParciais)}
            </Text>

            <Text style={styles.gasto}>Gastos: {formatarMoeda(gastos)}</Text>

            <Text style={styles.normalText}>
              Transações no mês: {totalTransacoesMes}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>
          {modoEdicao ? "Editar transação" : "Nova transação"}
        </Text>

        {modoEdicao && (
          <View style={styles.editNotice}>
            <Text style={styles.editNoticeText}>
              Você está editando uma transação existente.
            </Text>
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Descrição"
          placeholderTextColor="#64748B"
          value={descricao}
          onChangeText={setDescricao}
        />

        <TextInput
          style={styles.input}
          placeholder="Categoria"
          placeholderTextColor="#64748B"
          value={categoria}
          onChangeText={setCategoria}
        />

        <TextInput
          style={styles.input}
          placeholder="Valor"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          value={valor}
          onChangeText={setValor}
        />

        {modoEdicao ? (
          <>
            <View style={styles.tipoEdicao}>
              <TouchableOpacity
                style={[
                  styles.tipoButton,
                  tipoEditando === "entrada" && styles.tipoEntradaAtivo,
                ]}
                onPress={() => setTipoEditando("entrada")}
              >
                <Text
                  style={[
                    styles.tipoButtonText,
                    tipoEditando === "entrada" && styles.tipoButtonTextAtivo,
                  ]}
                >
                  Entrada
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tipoButton,
                  tipoEditando === "gasto" && styles.tipoGastoAtivo,
                ]}
                onPress={() => setTipoEditando("gasto")}
              >
                <Text
                  style={[
                    styles.tipoButtonText,
                    tipoEditando === "gasto" && styles.tipoButtonTextAtivo,
                  ]}
                >
                  Gasto
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.botaoSalvarEdicao}
              onPress={salvarEdicao}
            >
              <Text style={styles.botaoTexto}>Salvar edição</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelar}
              onPress={limparFormulario}
            >
              <Text style={styles.botaoCancelarTexto}>Cancelar edição</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.botoes}>
            <TouchableOpacity
              style={[styles.botao, styles.botaoEntrada]}
              onPress={() => adicionarTransacao("entrada")}
            >
              <Text style={styles.botaoTexto}>+ Entrada</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.botao, styles.botaoGasto]}
              onPress={() => adicionarTransacao("gasto")}
            >
              <Text style={styles.botaoTexto}>- Gasto</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.sectionTitle}>Análise do mês</Text>

        <View style={styles.analysisCard}>
          <View style={styles.analysisHeader}>
            <Text style={styles.analysisTitle}>Resumo inteligente</Text>
            <Text style={styles.analysisIcon}>📊</Text>
          </View>

          <Text style={styles.analysisMessage}>{mensagemAnaliseMensal()}</Text>

          <View style={styles.analysisGrid}>
            <View style={styles.analysisItem}>
              <Text style={styles.analysisLabel}>Categoria que mais gastou</Text>
              <Text style={styles.analysisValue}>
                {categoriaMaisGastou ? categoriaMaisGastou.categoria : "Nenhuma"}
              </Text>
              <Text style={styles.analysisSubValue}>
                {categoriaMaisGastou
                  ? formatarMoeda(categoriaMaisGastou.total)
                  : formatarMoeda(0)}
              </Text>
            </View>

            <View style={styles.analysisItem}>
              <Text style={styles.analysisLabel}>Maior gasto</Text>
              <Text style={styles.analysisValue}>
                {maiorTransacaoGasto ? maiorTransacaoGasto.descricao : "Nenhum"}
              </Text>
              <Text style={styles.analysisSubValue}>
                {maiorTransacaoGasto
                  ? formatarMoeda(maiorTransacaoGasto.valor)
                  : formatarMoeda(0)}
              </Text>
            </View>

            <View style={styles.analysisItem}>
              <Text style={styles.analysisLabel}>Média dos gastos</Text>
              <Text style={styles.analysisValue}>
                {formatarMoeda(mediaGastos)}
              </Text>
              <Text style={styles.analysisSubValue}>
                {gastosDoMes.length} gasto(s)
              </Text>
            </View>

            <View style={styles.analysisItem}>
              <Text style={styles.analysisLabel}>Receitas parciais</Text>
              <Text style={styles.analysisValue}>
                {formatarMoeda(receitasParciais)}
              </Text>
              <Text style={styles.analysisSubValue}>
                Investimentos ainda não resgatados
              </Text>
            </View>

            <View style={styles.analysisItemFull}>
              <Text style={styles.analysisLabel}>Média por transação</Text>
              <Text style={styles.analysisValue}>
                {formatarMoeda(mediaTransacoes)}
              </Text>
              <Text style={styles.analysisSubValue}>
                {totalTransacoesMes} movimentação(ões)
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Gastos por categoria</Text>

        {categorias.length === 0 ? (
          <View style={styles.emptyChart}>
            <Text style={styles.emptyChartText}>
              Nenhum gasto cadastrado para este mês.
            </Text>
          </View>
        ) : (
          <View style={styles.chartCard}>
            {categorias.map((item, index) => {
              const largura =
                maiorGasto > 0 ? (item.total / maiorGasto) * 100 : 0;

              const larguraBarra = `${largura}%` as DimensionValue;

              return (
                <View key={item.categoria} style={styles.chartItem}>
                  <View style={styles.chartHeader}>
                    <Text style={styles.chartLabel}>
                      {index + 1}. {item.categoria}
                    </Text>

                    <Text style={styles.chartValue}>
                      {formatarMoeda(item.total)}
                    </Text>
                  </View>

                  <View style={styles.barBackground}>
                    <View style={[styles.barFill, { width: larguraBarra }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <Text style={styles.sectionTitle}>Histórico do mês</Text>
      </View>
    );
  }

  function renderEmpty() {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>💳</Text>
        <Text style={styles.emptyTitle}>Nenhuma transação neste mês</Text>
        <Text style={styles.emptyText}>
          Adicione entradas ou gastos para acompanhar o saldo do período.
        </Text>
      </View>
    );
  }

  function renderTransacao(item: Transacao) {
    const isParcial = transacaoEhReceitaParcial(item);

    return (
      <View key={item.id} style={[styles.card, isParcial && styles.partialCard]}>
        <View style={styles.cardTop}>
          <Text style={styles.cardTitle}>
            {isParcial ? "🟡" : item.tipo === "entrada" ? "🟢" : "🔴"}{" "}
            {item.descricao}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity onPress={() => iniciarEdicao(item)}>
              <Text style={styles.edit}>✏️</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => excluirTransacao(item.id)}>
              <Text style={styles.delete}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.cardText}>Categoria: {item.categoria}</Text>

        {isParcial && <Text style={styles.partialBadge}>Receita parcial</Text>}

        <Text style={styles.cardDate}>
          Data: {criarDataLocal(item.data).toLocaleDateString("pt-BR")}
        </Text>

        <Text
          style={[
            styles.cardValor,
            item.tipo === "gasto" ? styles.valorGasto : styles.valorEntrada,
            isParcial && styles.valorParcial,
          ]}
        >
          {item.tipo === "gasto" ? "-" : "+"} {formatarMoeda(item.valor)}
        </Text>

        {isParcial && (
          <TouchableOpacity
            style={styles.rescueButton}
            onPress={() => transformarParcialEmEntradaReal(item)}
          >
            <Text style={styles.rescueButtonText}>
              Transformar em entrada real
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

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
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
      >
        {renderHeader()}

        {transacoesDoMes.length === 0
          ? renderEmpty()
          : transacoesDoMes.map((item) => renderTransacao(item))}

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

  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 170,
    backgroundColor: "#0F172A",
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
    marginTop: 8,
    marginBottom: 22,
    fontSize: 16,
    lineHeight: 22,
  },

  monthCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
  },

  monthLabel: {
    color: "#94A3B8",
    fontSize: 13,
  },

  monthText: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 6,
    textTransform: "capitalize",
  },

  monthActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },

  monthButton: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },

  monthButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
    fontSize: 13,
  },

  currentMonthButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },

  currentMonthButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
  },

  resumo: {
    backgroundColor: "#1E293B",
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 24,
  },

  label: {
    color: "#94A3B8",
  },

  saldo: {
    color: "#22C55E",
    fontSize: 34,
    fontWeight: "bold",
    marginTop: 8,
  },

  saldoNegativo: {
    color: "#EF4444",
  },

  resumoLinha: {
    marginTop: 16,
    gap: 6,
  },

  entrada: {
    color: "#22C55E",
    fontWeight: "bold",
  },

  partialIncomeText: {
    color: "#FBBF24",
    fontWeight: "bold",
  },

  gasto: {
    color: "#EF4444",
    fontWeight: "bold",
  },

  normalText: {
    color: "#CBD5E1",
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  input: {
    backgroundColor: "#1E293B",
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    fontSize: 15,
  },

  botoes: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 24,
  },

  botao: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },

  botaoEntrada: {
    backgroundColor: "#22C55E",
  },

  botaoGasto: {
    backgroundColor: "#EF4444",
  },

  botaoTexto: {
    color: "#020617",
    fontWeight: "bold",
    fontSize: 15,
  },

  editNotice: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },

  editNoticeText: {
    color: "#BAE6FD",
  },

  tipoEdicao: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },

  tipoButton: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },

  tipoEntradaAtivo: {
    backgroundColor: "#22C55E",
    borderColor: "#22C55E",
  },

  tipoGastoAtivo: {
    backgroundColor: "#EF4444",
    borderColor: "#EF4444",
  },

  tipoButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  tipoButtonTextAtivo: {
    color: "#020617",
  },

  botaoSalvarEdicao: {
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },

  botaoCancelar: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 24,
  },

  botaoCancelarTexto: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  analysisCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
  },

  analysisHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },

  analysisTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  analysisIcon: {
    fontSize: 28,
  },

  analysisMessage: {
    color: "#CBD5E1",
    lineHeight: 20,
    marginBottom: 16,
  },

  analysisGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  analysisItem: {
    width: "47%",
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 14,
  },

  analysisItemFull: {
    width: "100%",
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 14,
  },

  analysisLabel: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
  },

  analysisValue: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },

  analysisSubValue: {
    color: "#38BDF8",
    fontSize: 13,
    fontWeight: "bold",
    marginTop: 6,
  },

  chartCard: {
    backgroundColor: "#1E293B",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 24,
  },

  chartItem: {
    marginBottom: 14,
  },

  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },

  chartLabel: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  chartValue: {
    color: "#CBD5E1",
  },

  barBackground: {
    height: 10,
    backgroundColor: "#334155",
    borderRadius: 10,
    overflow: "hidden",
  },

  barFill: {
    height: "100%",
    backgroundColor: "#38BDF8",
    borderRadius: 10,
  },

  emptyChart: {
    backgroundColor: "#1E293B",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 24,
  },

  emptyChartText: {
    color: "#94A3B8",
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    padding: 22,
    borderRadius: 20,
    alignItems: "center",
    marginBottom: 20,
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
    lineHeight: 20,
  },

  card: {
    backgroundColor: "#1E293B",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 12,
  },

  partialCard: {
    borderColor: "#FBBF24",
  },

  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },

  cardTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
    flex: 1,
  },

  cardText: {
    color: "#94A3B8",
    marginTop: 8,
  },

  partialBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#422006",
    color: "#FBBF24",
    borderWidth: 1,
    borderColor: "#92400E",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 10,
  },

  cardDate: {
    color: "#64748B",
    marginTop: 8,
    fontSize: 13,
  },

  cardValor: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "bold",
  },

  valorEntrada: {
    color: "#22C55E",
  },

  valorGasto: {
    color: "#EF4444",
  },

  valorParcial: {
    color: "#FBBF24",
  },

  rescueButton: {
    backgroundColor: "#FBBF24",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 14,
  },

  rescueButtonText: {
    color: "#422006",
    fontWeight: "bold",
  },

  actions: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
  },

  edit: {
    fontSize: 19,
  },

  delete: {
    fontSize: 19,
  },

  bottomSpace: {
    height: 80,
  },
});