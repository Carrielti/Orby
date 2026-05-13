import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  DimensionValue,
} from "react-native";
import { Link, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ScreenContainer from "../components/ScreenContainer";

type Atividade = {
  id: string;
  titulo: string;
  categoria: string;
  data: string;
  lembrete: string;
  minutosAntes: number;
  concluida: boolean;
};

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

type Habito = {
  id: string;
  titulo: string;
  categoria: string;
  sequencia: number;
  ultimoDiaFeito: string | null;
  criadoEm: string;
};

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

const ATIVIDADES_KEY = "@orby:atividades";
const FINANCAS_KEY = "@orby:financas";
const HABITOS_KEY = "@orby:habitos";
const INVESTIMENTOS_KEY = "@orby:investimentos";

export default function Home() {
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [habitos, setHabitos] = useState<Habito[]>([]);
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);

  async function carregarDados() {
    try {
      const dadosAtividades = await AsyncStorage.getItem(ATIVIDADES_KEY);
      const dadosFinancas = await AsyncStorage.getItem(FINANCAS_KEY);
      const dadosHabitos = await AsyncStorage.getItem(HABITOS_KEY);
      const dadosInvestimentos = await AsyncStorage.getItem(INVESTIMENTOS_KEY);

      const listaAtividades = dadosAtividades
        ? JSON.parse(dadosAtividades)
        : [];

      const listaFinancas = dadosFinancas ? JSON.parse(dadosFinancas) : [];

      const listaHabitos = dadosHabitos ? JSON.parse(dadosHabitos) : [];

      const listaInvestimentos = dadosInvestimentos
        ? JSON.parse(dadosInvestimentos)
        : [];

      setAtividades(Array.isArray(listaAtividades) ? listaAtividades : []);
      setTransacoes(Array.isArray(listaFinancas) ? listaFinancas : []);
      setHabitos(Array.isArray(listaHabitos) ? listaHabitos : []);
      setInvestimentos(
        Array.isArray(listaInvestimentos) ? listaInvestimentos : [],
      );
    } catch (error) {
      console.log("Erro ao carregar dados:", error);
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, []),
  );

  function obterDataHoje() {
    const hojeAtual = new Date();
    const ano = hojeAtual.getFullYear();
    const mes = String(hojeAtual.getMonth() + 1).padStart(2, "0");
    const dia = String(hojeAtual.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
  }

  function criarDataLocal(data: string) {
    if (data.includes("T")) {
      return new Date(data);
    }

    const [ano, mes, dia] = data.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
  }

  function removerHorario(data: Date) {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate());
  }

  function transacaoEhReceitaParcial(item: Transacao) {
    return item.tipo === "receita_parcial" || item.status === "parcial";
  }

  function transacaoEhDoMesAtual(item: Transacao) {
    const dataTransacao = criarDataLocal(item.data);
    const hojeAtual = new Date();

    return (
      dataTransacao.getMonth() === hojeAtual.getMonth() &&
      dataTransacao.getFullYear() === hojeAtual.getFullYear()
    );
  }

  function calcularDiasCorridos(dataInicial: string) {
    if (!dataInicial) return 0;

    const inicio = criarDataLocal(dataInicial);
    const hojeLocal = criarDataLocal(obterDataHoje());

    const diferenca = hojeLocal.getTime() - inicio.getTime();

    return Math.floor(diferenca / (1000 * 60 * 60 * 24));
  }

  function calcularDiasUteis(dataInicial: string) {
    if (!dataInicial) return 0;

    const inicio = criarDataLocal(dataInicial);
    const hojeLocal = criarDataLocal(obterDataHoje());

    let diasUteis = 0;
    const dataAtual = new Date(inicio);

    dataAtual.setDate(dataAtual.getDate() + 1);

    while (dataAtual <= hojeLocal) {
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

  function calcularRendimentoInvestimento(item: Investimento) {
    const diasPassados = calcularDiasPassados(
      item.ultimaAtualizacao,
      item.tipoRendimento,
    );

    const valorAtualEmReal = converterParaReal(
      item.valorAtual,
      item.moeda,
      item.cotacaoDolar || 0,
    );

    if (diasPassados <= 0 || !item.ativo) {
      return {
        diasPassados,
        rendimentoOriginal: 0,
        rendimentoEmReal: 0,
        valorAtualEmReal,
        valorProjetadoEmReal: valorAtualEmReal,
      };
    }

    let rendimentoOriginal = 0;
    let valorFinalOriginal = item.valorAtual;

    if (item.tipoRendimento === "fixo") {
      rendimentoOriginal = item.rendimentoDiarioFixo * diasPassados;
      valorFinalOriginal = item.valorAtual + rendimentoOriginal;
    } else {
      valorFinalOriginal =
        item.valorAtual * Math.pow(1 + item.taxaDiaria / 100, diasPassados);

      rendimentoOriginal = valorFinalOriginal - item.valorAtual;
    }

    const rendimentoEmReal = converterParaReal(
      rendimentoOriginal,
      item.moeda,
      item.cotacaoDolar || 0,
    );

    const valorProjetadoEmReal = converterParaReal(
      valorFinalOriginal,
      item.moeda,
      item.cotacaoDolar || 0,
    );

    return {
      diasPassados,
      rendimentoOriginal,
      rendimentoEmReal,
      valorAtualEmReal,
      valorProjetadoEmReal,
    };
  }

  const hoje = new Date();
  const hojeSemHorario = removerHorario(hoje);

  const totalAtividades = atividades.length;

  const concluidas = atividades.filter((item) => item.concluida).length;

  const atrasadas = atividades.filter((item) => {
    if (item.concluida) return false;

    const dataAtividade = removerHorario(criarDataLocal(item.data));

    return dataAtividade < hojeSemHorario;
  }).length;

  const atividadesHoje = atividades.filter((item) => {
    const data = criarDataLocal(item.data);

    return (
      data.getDate() === hoje.getDate() &&
      data.getMonth() === hoje.getMonth() &&
      data.getFullYear() === hoje.getFullYear()
    );
  }).length;

  const transacoesDoMesAtual = transacoes.filter(transacaoEhDoMesAtual);

  const entradasReais = transacoesDoMesAtual
    .filter(
      (item) => item.tipo === "entrada" && !transacaoEhReceitaParcial(item),
    )
    .reduce((total, item) => total + item.valor, 0);

  const receitasParciais = transacoesDoMesAtual
    .filter((item) => transacaoEhReceitaParcial(item))
    .reduce((total, item) => total + item.valor, 0);

  const gastos = transacoesDoMesAtual
    .filter((item) => item.tipo === "gasto")
    .reduce((total, item) => total + item.valor, 0);

  const saldoDisponivel = entradasReais - gastos;

  const totalHabitos = habitos.length;

  const habitosFeitosHoje = habitos.filter(
    (item) => item.ultimoDiaFeito === obterDataHoje(),
  ).length;

  const maiorSequencia =
    habitos.length > 0
      ? Math.max(...habitos.map((item) => item.sequencia || 0))
      : 0;

  const porcentagemConcluida =
    totalAtividades > 0 ? Math.round((concluidas / totalAtividades) * 100) : 0;

  const larguraProgresso = `${porcentagemConcluida}%` as DimensionValue;

  const porcentagemHabitos =
    totalHabitos > 0 ? Math.round((habitosFeitosHoje / totalHabitos) * 100) : 0;

  const larguraHabitos = `${porcentagemHabitos}%` as DimensionValue;

  const proximasAtividades = atividades
    .filter((item) => !item.concluida)
    .sort(
      (a, b) =>
        criarDataLocal(a.data).getTime() - criarDataLocal(b.data).getTime(),
    )
    .slice(0, 3);

  const totalCarteiraInvestimentos = investimentos.reduce((total, item) => {
    const resumo = calcularRendimentoInvestimento(item);
    return total + resumo.valorAtualEmReal;
  }, 0);

  const rendimentoPendenteInvestimentos = investimentos.reduce(
    (total, item) => {
      const resumo = calcularRendimentoInvestimento(item);
      return total + resumo.rendimentoEmReal;
    },
    0,
  );

  const totalProjetadoInvestimentos =
    totalCarteiraInvestimentos + rendimentoPendenteInvestimentos;

  const investimentosAtivos = investimentos.filter((item) => item.ativo).length;

  function formatarMoeda(valor: number) {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function saudacao() {
    const hora = new Date().getHours();

    if (hora < 12) return "Bom dia";
    if (hora < 18) return "Boa tarde";
    return "Boa noite";
  }

  function formatarData(data: string) {
    const dataFormatada = criarDataLocal(data);

    return dataFormatada.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  }

  function formatarLembrete(lembrete: string) {
    if (!lembrete) return "Sem horário";
    return lembrete;
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{saudacao()} 👋</Text>
          <Text style={styles.title}>Orby</Text>
        </View>

        <Link href="/perfil" asChild>
          <TouchableOpacity style={styles.profileButton}>
            <Text style={styles.profileIcon}>⚙️</Text>
          </TouchableOpacity>
        </Link>
      </View>

      <Text style={styles.subtitle}>
        Organize sua rotina, acompanhe seus estudos e controle suas finanças em
        um só lugar.
      </Text>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Saldo disponível do mês</Text>

        <Text
          style={[
            styles.balanceValue,
            saldoDisponivel < 0 && styles.balanceValueNegative,
          ]}
        >
          {formatarMoeda(saldoDisponivel)}
        </Text>

        <Text style={styles.balanceHint}>
          Receitas parciais de investimentos não entram no saldo até serem
          resgatadas.
        </Text>

        <View style={styles.balanceDetails}>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Entradas reais</Text>
            <Text style={styles.incomeValue}>
              {formatarMoeda(entradasReais)}
            </Text>
          </View>

          <View style={styles.balanceDivider} />

          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Receitas parciais</Text>
            <Text style={styles.partialValue}>
              {formatarMoeda(receitasParciais)}
            </Text>
          </View>

          <View style={styles.balanceDivider} />

          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Gastos</Text>
            <Text style={styles.expenseValue}>{formatarMoeda(gastos)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.investmentsCard}>
        <View style={styles.investmentsHeader}>
          <View>
            <Text style={styles.investmentsLabel}>Investimentos</Text>
            <Text style={styles.investmentsTitle}>Carteira atual</Text>
          </View>

          <Text style={styles.investmentsIcon}>📈</Text>
        </View>

        {investimentos.length === 0 ? (
          <Text style={styles.investmentsEmpty}>
            Nenhum investimento cadastrado ainda.
          </Text>
        ) : (
          <>
            <Text style={styles.investmentsValue}>
              {formatarMoeda(totalCarteiraInvestimentos)}
            </Text>

            <View style={styles.investmentsDetails}>
              <View style={styles.investmentsDetailItem}>
                <Text style={styles.investmentsDetailLabel}>Pendente</Text>
                <Text style={styles.investmentsPending}>
                  {formatarMoeda(rendimentoPendenteInvestimentos)}
                </Text>
              </View>

              <View style={styles.investmentsDivider} />

              <View style={styles.investmentsDetailItem}>
                <Text style={styles.investmentsDetailLabel}>Projetado</Text>
                <Text style={styles.investmentsProjected}>
                  {formatarMoeda(totalProjetadoInvestimentos)}
                </Text>
              </View>
            </View>

            <Text style={styles.investmentsText}>
              {investimentosAtivos} investimento(s) ativo(s) na sua carteira.
            </Text>
          </>
        )}

        <Link href="/investimentos" asChild>
          <TouchableOpacity style={styles.investmentsButton}>
            <Text style={styles.investmentsButtonText}>Ver investimentos</Text>
          </TouchableOpacity>
        </Link>
      </View>

      <Text style={styles.sectionTitle}>Resumo do dia</Text>

      <View style={styles.dashboard}>
        <View style={styles.cardResumo}>
          <Text style={styles.cardIcon}>📌</Text>
          <Text style={styles.cardNumber}>{totalAtividades}</Text>
          <Text style={styles.cardLabel}>Atividades</Text>
        </View>

        <View style={styles.cardResumo}>
          <Text style={styles.cardIcon}>📅</Text>
          <Text style={styles.cardNumber}>{atividadesHoje}</Text>
          <Text style={styles.cardLabel}>Hoje</Text>
        </View>

        <View style={styles.cardResumo}>
          <Text style={styles.cardIcon}>⚠️</Text>
          <Text style={[styles.cardNumber, atrasadas > 0 && styles.warning]}>
            {atrasadas}
          </Text>
          <Text style={styles.cardLabel}>Atrasadas</Text>
        </View>

        <View style={styles.cardResumo}>
          <Text style={styles.cardIcon}>✅</Text>
          <Text style={styles.cardNumber}>{concluidas}</Text>
          <Text style={styles.cardLabel}>Concluídas</Text>
        </View>
      </View>

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>Progresso das atividades</Text>
          <Text style={styles.progressPercent}>{porcentagemConcluida}%</Text>
        </View>

        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: larguraProgresso }]} />
        </View>

        <Text style={styles.progressText}>
          {totalAtividades === 0
            ? "Você ainda não cadastrou atividades."
            : `${concluidas} de ${totalAtividades} atividades concluídas.`}
        </Text>
      </View>

      <View style={styles.habitsCard}>
        <View style={styles.habitsHeader}>
          <View>
            <Text style={styles.habitsTitle}>Metas e hábitos</Text>
            <Text style={styles.habitsSubtitle}>Sua evolução de hoje</Text>
          </View>

          <Text style={styles.habitsIcon}>🎯</Text>
        </View>

        <View style={styles.habitsStats}>
          <View style={styles.habitStatItem}>
            <Text style={styles.habitStatNumber}>{totalHabitos}</Text>
            <Text style={styles.habitStatLabel}>Criados</Text>
          </View>

          <View style={styles.habitStatDivider} />

          <View style={styles.habitStatItem}>
            <Text style={styles.habitStatNumber}>{habitosFeitosHoje}</Text>
            <Text style={styles.habitStatLabel}>Feitos hoje</Text>
          </View>

          <View style={styles.habitStatDivider} />

          <View style={styles.habitStatItem}>
            <Text style={styles.habitStatNumber}>{maiorSequencia}</Text>
            <Text style={styles.habitStatLabel}>Maior sequência</Text>
          </View>
        </View>

        <View style={styles.progressBar}>
          <View
            style={[styles.habitsProgressFill, { width: larguraHabitos }]}
          />
        </View>

        <Text style={styles.progressText}>
          {totalHabitos === 0
            ? "Você ainda não criou hábitos."
            : `${habitosFeitosHoje} de ${totalHabitos} hábitos feitos hoje.`}
        </Text>

        <Link href="/habitos" asChild>
          <TouchableOpacity style={styles.habitsButton}>
            <Text style={styles.habitsButtonText}>Ver metas e hábitos</Text>
          </TouchableOpacity>
        </Link>
      </View>

      <Text style={styles.sectionTitle}>Próximas ações</Text>

      <View style={styles.nextCard}>
        {proximasAtividades.length === 0 ? (
          <Text style={styles.emptyText}>
            Nenhuma atividade pendente no momento. Aproveite para organizar uma
            nova meta.
          </Text>
        ) : (
          proximasAtividades.map((item) => (
            <View key={item.id} style={styles.nextItem}>
              <View style={styles.nextDot} />

              <View style={styles.nextInfo}>
                <Text style={styles.nextTitle}>{item.titulo}</Text>
                <Text style={styles.nextCategory}>
                  {item.categoria} • {formatarData(item.data)} •{" "}
                  {formatarLembrete(item.lembrete)}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Text style={styles.sectionTitle}>Acessos rápidos</Text>

      <Link href="/atividades" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>📚</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Atividades</Text>
            <Text style={styles.menuText}>Ver tarefas, prazos e lembretes</Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <Link href="/calculadora" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>🧮</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Calculadora</Text>
            <Text style={styles.menuText}>Faça contas rápidas no Orby</Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <Link href="/calendario" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>📅</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Calendário</Text>
            <Text style={styles.menuText}>
              Ver tarefas organizadas por data
            </Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <Link href="/financas" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>💰</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Finanças</Text>
            <Text style={styles.menuText}>
              Controlar entradas, gastos e receitas parciais
            </Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <Link href="/investimentos" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>📈</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Investimentos</Text>
            <Text style={styles.menuText}>
              Acompanhar carteira e rendimentos
            </Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <Link href="/habitos" asChild>
        <TouchableOpacity style={styles.menuCard}>
          <View style={styles.menuIconBox}>
            <Text style={styles.menuIcon}>🎯</Text>
          </View>

          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>Metas e Hábitos</Text>
            <Text style={styles.menuText}>Acompanhe sua evolução diária</Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </Link>

      <View style={styles.bottomSpace} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  greeting: {
    color: "#94A3B8",
    fontSize: 16,
    marginBottom: 4,
  },

  title: {
    color: "#FFFFFF",
    fontSize: 40,
    fontWeight: "bold",
  },

  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },

  profileIcon: {
    fontSize: 22,
  },

  subtitle: {
    color: "#94A3B8",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },

  balanceCard: {
    backgroundColor: "#1E293B",
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 28,
  },

  balanceLabel: {
    color: "#94A3B8",
    fontSize: 14,
  },

  balanceValue: {
    color: "#22C55E",
    fontSize: 34,
    fontWeight: "bold",
    marginTop: 8,
  },

  balanceValueNegative: {
    color: "#EF4444",
  },

  balanceHint: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },

  balanceDetails: {
    marginTop: 22,
    flexDirection: "row",
    backgroundColor: "#0F172A",
    padding: 16,
    borderRadius: 18,
  },

  balanceItem: {
    flex: 1,
  },

  balanceItemLabel: {
    color: "#94A3B8",
    fontSize: 12,
    marginBottom: 6,
  },

  incomeValue: {
    color: "#22C55E",
    fontWeight: "bold",
    fontSize: 14,
  },

  partialValue: {
    color: "#FBBF24",
    fontWeight: "bold",
    fontSize: 14,
  },

  expenseValue: {
    color: "#EF4444",
    fontWeight: "bold",
    fontSize: 14,
  },

  balanceDivider: {
    width: 1,
    backgroundColor: "#334155",
    marginHorizontal: 10,
  },

  investmentsCard: {
    backgroundColor: "#1E293B",
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 28,
  },

  investmentsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  investmentsLabel: {
    color: "#94A3B8",
    fontSize: 14,
  },

  investmentsTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 4,
  },

  investmentsIcon: {
    fontSize: 32,
  },

  investmentsValue: {
    color: "#22C55E",
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 16,
  },

  investmentsEmpty: {
    color: "#94A3B8",
    lineHeight: 20,
    marginBottom: 16,
  },

  investmentsDetails: {
    flexDirection: "row",
    backgroundColor: "#0F172A",
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },

  investmentsDetailItem: {
    flex: 1,
  },

  investmentsDetailLabel: {
    color: "#94A3B8",
    fontSize: 13,
    marginBottom: 6,
  },

  investmentsPending: {
    color: "#38BDF8",
    fontWeight: "bold",
    fontSize: 15,
  },

  investmentsProjected: {
    color: "#22C55E",
    fontWeight: "bold",
    fontSize: 15,
  },

  investmentsDivider: {
    width: 1,
    backgroundColor: "#334155",
    marginHorizontal: 14,
  },

  investmentsText: {
    color: "#94A3B8",
    fontSize: 13,
    marginBottom: 14,
  },

  investmentsButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },

  investmentsButtonText: {
    color: "#38BDF8",
    fontWeight: "bold",
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  dashboard: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },

  cardResumo: {
    backgroundColor: "#1E293B",
    width: "47%",
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#334155",
  },

  cardIcon: {
    fontSize: 22,
    marginBottom: 10,
  },

  cardNumber: {
    color: "#38BDF8",
    fontSize: 30,
    fontWeight: "bold",
  },

  warning: {
    color: "#F97316",
  },

  cardLabel: {
    color: "#CBD5E1",
    marginTop: 6,
  },

  progressCard: {
    backgroundColor: "#1E293B",
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 28,
  },

  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  progressTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },

  progressPercent: {
    color: "#38BDF8",
    fontWeight: "bold",
  },

  progressBar: {
    height: 10,
    backgroundColor: "#0F172A",
    borderRadius: 999,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#38BDF8",
    borderRadius: 999,
  },

  progressText: {
    color: "#94A3B8",
    marginTop: 10,
    fontSize: 13,
  },

  habitsCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 22,
    padding: 18,
    marginBottom: 28,
  },

  habitsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  habitsTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  habitsSubtitle: {
    color: "#94A3B8",
    marginTop: 4,
    fontSize: 13,
  },

  habitsIcon: {
    fontSize: 32,
  },

  habitsStats: {
    flexDirection: "row",
    backgroundColor: "#0F172A",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },

  habitStatItem: {
    flex: 1,
    alignItems: "center",
  },

  habitStatNumber: {
    color: "#38BDF8",
    fontSize: 24,
    fontWeight: "bold",
  },

  habitStatLabel: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 4,
    textAlign: "center",
  },

  habitStatDivider: {
    width: 1,
    backgroundColor: "#334155",
    marginHorizontal: 8,
  },

  habitsProgressFill: {
    height: "100%",
    backgroundColor: "#22C55E",
    borderRadius: 999,
  },

  habitsButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 14,
  },

  habitsButtonText: {
    color: "#38BDF8",
    fontWeight: "bold",
  },

  nextCard: {
    backgroundColor: "#1E293B",
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 28,
  },

  nextItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },

  nextDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#38BDF8",
    marginRight: 12,
  },

  nextInfo: {
    flex: 1,
  },

  nextTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },

  nextCategory: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 3,
  },

  emptyText: {
    color: "#94A3B8",
    lineHeight: 20,
  },

  menuCard: {
    backgroundColor: "#1E293B",
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  menuIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  menuIcon: {
    fontSize: 24,
  },

  menuInfo: {
    flex: 1,
  },

  menuTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
  },

  menuText: {
    color: "#94A3B8",
    marginTop: 4,
    fontSize: 13,
  },

  arrow: {
    color: "#64748B",
    fontSize: 32,
    marginLeft: 8,
  },

  bottomSpace: {
    height: 120,
  },
});
