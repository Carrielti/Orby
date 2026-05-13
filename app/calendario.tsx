import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";

type Lembrete = {
  label: string;
  minutos: number;
};

type TipoRepeticao = "nenhuma" | "semanal";

type Atividade = {
  id: string;
  titulo: string;
  categoria: string;
  data: string;

  lembrete: string;
  minutosAntes: number;

  lembretes?: Lembrete[];
  notificationIds?: string[];

  concluida: boolean;

  repeticao?: TipoRepeticao;
  diasSemana?: number[];
  diaSemana?: number | null;
  horarioLimite?: string;
  atividadeRecorrente?: boolean;
  atividadeOrigemId?: string;
};

type DiaCalendario = {
  dataISO: string;
  dia: number;
  pertenceAoMesAtual: boolean;
};

const ATIVIDADES_KEY = "@orby:atividades";

export default function Calendario() {
  const router = useRouter();

  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [mesAtual, setMesAtual] = useState(new Date());
  const [dataSelecionada, setDataSelecionada] = useState(obterDataHoje());

  async function carregarAtividades() {
    try {
      const dados = await AsyncStorage.getItem(ATIVIDADES_KEY);
      const lista: Atividade[] = dados ? JSON.parse(dados) : [];

      setAtividades(Array.isArray(lista) ? lista : []);
    } catch (error) {
      console.log("Erro ao carregar atividades no calendário:", error);
      setAtividades([]);
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarAtividades();
    }, [])
  );

  function obterDataHoje() {
    const hoje = new Date();
    return formatarDataISO(hoje);
  }

  function formatarDataISO(data: Date) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
  }

  function criarDataLocal(dataISO: string) {
    if (dataISO.includes("T")) {
      return new Date(dataISO);
    }

    const [ano, mes, dia] = dataISO.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
  }

  function obterDataISOAtividade(item: Atividade) {
    return formatarDataISO(criarDataLocal(item.data));
  }

  function formatarMesAno(data: Date) {
    return data.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    });
  }

  function formatarDataCompleta(dataISO: string) {
    return criarDataLocal(dataISO).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  function formatarHorario(dataISO: string) {
    const data = criarDataLocal(dataISO);

    return data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function mudarMes(quantidade: number) {
    const novaData = new Date(mesAtual);
    novaData.setMonth(novaData.getMonth() + quantidade);

    setMesAtual(novaData);

    const novaDataSelecionada = new Date(
      novaData.getFullYear(),
      novaData.getMonth(),
      1
    );

    setDataSelecionada(formatarDataISO(novaDataSelecionada));
  }

  function voltarParaHoje() {
    const hoje = new Date();

    setMesAtual(hoje);
    setDataSelecionada(formatarDataISO(hoje));
  }

  function gerarDiasDoCalendario() {
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();

    const primeiroDiaDoMes = new Date(ano, mes, 1);
    const ultimoDiaDoMes = new Date(ano, mes + 1, 0);

    const diaSemanaInicio = primeiroDiaDoMes.getDay();

    const dias: DiaCalendario[] = [];

    const inicioCalendario = new Date(primeiroDiaDoMes);
    inicioCalendario.setDate(primeiroDiaDoMes.getDate() - diaSemanaInicio);

    for (let i = 0; i < 42; i++) {
      const data = new Date(inicioCalendario);
      data.setDate(inicioCalendario.getDate() + i);

      dias.push({
        dataISO: formatarDataISO(data),
        dia: data.getDate(),
        pertenceAoMesAtual:
          data.getMonth() === mes && data.getFullYear() === ano,
      });
    }

    return dias;
  }

  function atividadesDoDia(dataISO: string) {
    return atividades
      .filter((item) => obterDataISOAtividade(item) === dataISO)
      .sort(
        (a, b) =>
          criarDataLocal(a.data).getTime() - criarDataLocal(b.data).getTime()
      );
  }

  function quantidadeAtividadesNoDia(dataISO: string) {
    return atividadesDoDia(dataISO).length;
  }

  function diaTemAtividade(dataISO: string) {
    return quantidadeAtividadesNoDia(dataISO) > 0;
  }

  function diaTemAtividadePendente(dataISO: string) {
    return atividadesDoDia(dataISO).some((item) => !item.concluida);
  }

  function diaTemAtividadeRecorrente(dataISO: string) {
    return atividadesDoDia(dataISO).some((item) => item.atividadeRecorrente);
  }

  function obterTextoLembretes(item: Atividade) {
    if (item.lembretes && item.lembretes.length > 0) {
      return item.lembretes.map((lembrete) => lembrete.label).join(", ");
    }

    return item.lembrete || "Sem lembrete";
  }

  function obterDiasSemanaDaAtividade(item: Atividade) {
    if (item.diasSemana && item.diasSemana.length > 0) {
      return item.diasSemana;
    }

    if (typeof item.diaSemana === "number") {
      return [item.diaSemana];
    }

    return [criarDataLocal(item.data).getDay()];
  }

  function obterNomeDiaSemana(valor: number) {
    const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    return dias[valor] || "Dia";
  }

  function obterTextoRecorrencia(item: Atividade) {
    if (!item.atividadeRecorrente || item.repeticao !== "semanal") {
      return "";
    }

    const dias = obterDiasSemanaDaAtividade(item)
      .map((dia) => obterNomeDiaSemana(dia))
      .join(", ");

    return `Repete semanalmente: ${dias}`;
  }

  function contarAtividadesDoMes() {
    return atividades.filter((item) => {
      const data = criarDataLocal(item.data);

      return (
        data.getMonth() === mesAtual.getMonth() &&
        data.getFullYear() === mesAtual.getFullYear()
      );
    });
  }

  const diasCalendario = useMemo(
    () => gerarDiasDoCalendario(),
    [mesAtual, atividades]
  );

  const atividadesSelecionadas = atividadesDoDia(dataSelecionada);

  const atividadesMes = contarAtividadesDoMes();

  const totalAtividadesMes = atividadesMes.length;

  const atividadesConcluidasMes = atividadesMes.filter(
    (item) => item.concluida
  ).length;

  const atividadesRecorrentesMes = atividadesMes.filter(
    (item) => item.atividadeRecorrente
  ).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Calendário</Text>

        <Text style={styles.subtitle}>
          Visualize suas atividades por dia, incluindo tarefas recorrentes e
          compromissos do mês.
        </Text>

        <View style={styles.monthCard}>
          <View style={styles.monthInfo}>
            <Text style={styles.monthLabel}>Mês selecionado</Text>
            <Text style={styles.monthText}>{formatarMesAno(mesAtual)}</Text>
          </View>

          <View style={styles.monthStats}>
            <Text style={styles.monthStatsText}>
              {totalAtividadesMes} atividade(s)
            </Text>

            <Text style={styles.monthStatsSubText}>
              {atividadesConcluidasMes} concluída(s)
            </Text>

            <Text style={styles.monthStatsRecurring}>
              {atividadesRecorrentesMes} recorrente(s)
            </Text>
          </View>
        </View>

        <View style={styles.monthActions}>
          <TouchableOpacity
            style={styles.monthButton}
            onPress={() => mudarMes(-1)}
          >
            <Text style={styles.monthButtonText}>← Anterior</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.todayButton} onPress={voltarParaHoje}>
            <Text style={styles.todayButtonText}>Hoje</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.monthButton}
            onPress={() => mudarMes(1)}
          >
            <Text style={styles.monthButtonText}>Próximo →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.weekHeader}>
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((dia) => (
            <Text key={dia} style={styles.weekDayText}>
              {dia}
            </Text>
          ))}
        </View>

        <View style={styles.calendarGrid}>
          {diasCalendario.map((item) => {
            const selecionado = item.dataISO === dataSelecionada;
            const hoje = item.dataISO === obterDataHoje();
            const temAtividade = diaTemAtividade(item.dataISO);
            const temPendente = diaTemAtividadePendente(item.dataISO);
            const temRecorrente = diaTemAtividadeRecorrente(item.dataISO);
            const quantidade = quantidadeAtividadesNoDia(item.dataISO);

            return (
              <TouchableOpacity
                key={item.dataISO}
                style={[
                  styles.dayCell,
                  !item.pertenceAoMesAtual && styles.dayCellInactive,
                  selecionado && styles.dayCellSelected,
                  hoje && styles.dayCellToday,
                  temRecorrente && styles.dayCellRecurring,
                ]}
                onPress={() => setDataSelecionada(item.dataISO)}
              >
                <Text
                  style={[
                    styles.dayText,
                    !item.pertenceAoMesAtual && styles.dayTextInactive,
                    selecionado && styles.dayTextSelected,
                  ]}
                >
                  {item.dia}
                </Text>

                {temAtividade && (
                  <View
                    style={[
                      styles.dot,
                      temPendente ? styles.dotPending : styles.dotDone,
                      temRecorrente && styles.dotRecurring,
                    ]}
                  />
                )}

                {quantidade > 1 && (
                  <Text
                    style={[
                      styles.dayCount,
                      selecionado && styles.dayCountSelected,
                    ]}
                  >
                    {quantidade}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Atividades do dia</Text>

        <View style={styles.selectedDayCard}>
          <Text style={styles.selectedDayTitle}>
            {formatarDataCompleta(dataSelecionada)}
          </Text>

          <Text style={styles.selectedDaySubtitle}>
            {atividadesSelecionadas.length === 0
              ? "Nenhuma atividade cadastrada para este dia."
              : `${atividadesSelecionadas.length} atividade(s) encontrada(s).`}
          </Text>
        </View>

        {atividadesSelecionadas.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyTitle}>Nada por aqui</Text>
            <Text style={styles.emptyText}>
              Crie uma atividade para este dia ou selecione outro dia no
              calendário.
            </Text>

            <TouchableOpacity
              style={styles.createButton}
              onPress={() => router.push("/nova-atividade")}
            >
              <Text style={styles.createButtonText}>Criar atividade</Text>
            </TouchableOpacity>
          </View>
        ) : (
          atividadesSelecionadas.map((item) => {
            const textoRecorrencia = obterTextoRecorrencia(item);

            return (
              <View
                key={item.id}
                style={[
                  styles.activityCard,
                  item.concluida && styles.doneCard,
                  item.atividadeRecorrente && styles.recurringCard,
                ]}
              >
                <View style={styles.activityHeader}>
                  <View style={styles.activityTitleBox}>
                    <Text style={styles.activityStatus}>
                      {item.concluida
                        ? "✅"
                        : item.atividadeRecorrente
                        ? "🔁"
                        : "🕒"}
                    </Text>

                    <View style={styles.activityInfo}>
                      <Text style={styles.activityTitle}>{item.titulo}</Text>
                      <Text style={styles.activityCategory}>
                        {item.categoria || "Sem categoria"}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() =>
                      router.push({
                        pathname: "/editar-atividade",
                        params: { id: item.id },
                      })
                    }
                  >
                    <Text style={styles.editButtonText}>Editar</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.activityDetails}>
                  <Text style={styles.activityText}>
                    📅 Horário: {formatarHorario(item.data)}
                  </Text>

                  <Text style={styles.activityText}>
                    🔔 Lembretes: {obterTextoLembretes(item)}
                  </Text>

                  <Text style={styles.activityText}>
                    Status: {item.concluida ? "Concluída" : "Pendente"}
                  </Text>

                  {textoRecorrencia.length > 0 && (
                    <Text style={styles.recurringText}>
                      🔁 {textoRecorrencia}
                    </Text>
                  )}

                  {item.horarioLimite && item.atividadeRecorrente && (
                    <Text style={styles.recurringText}>
                      ⏰ Horário limite: {item.horarioLimite}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={styles.bottomCreateButton}
          onPress={() => router.push("/nova-atividade")}
        >
          <Text style={styles.bottomCreateButtonText}>+ Nova atividade</Text>
        </TouchableOpacity>

        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>Legenda</Text>

          <View style={styles.legendRow}>
            <View style={[styles.legendDot, styles.dotPending]} />
            <Text style={styles.legendText}>Dia com atividade pendente</Text>
          </View>

          <View style={styles.legendRow}>
            <View style={[styles.legendDot, styles.dotDone]} />
            <Text style={styles.legendText}>Dia com atividades concluídas</Text>
          </View>

          <View style={styles.legendRow}>
            <View style={[styles.legendDot, styles.dotRecurring]} />
            <Text style={styles.legendText}>Dia com atividade recorrente</Text>
          </View>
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
    marginBottom: 22,
  },

  monthCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
  },

  monthInfo: {
    flex: 1,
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

  monthStats: {
    alignItems: "flex-end",
    justifyContent: "center",
  },

  monthStatsText: {
    color: "#38BDF8",
    fontWeight: "bold",
    fontSize: 14,
  },

  monthStatsSubText: {
    color: "#94A3B8",
    marginTop: 4,
    fontSize: 12,
  },

  monthStatsRecurring: {
    color: "#A78BFA",
    marginTop: 4,
    fontSize: 12,
    fontWeight: "bold",
  },

  monthActions: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },

  monthButton: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },

  monthButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
    fontSize: 13,
  },

  todayButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: "center",
  },

  todayButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
    fontSize: 13,
  },

  weekHeader: {
    flexDirection: "row",
    marginBottom: 8,
    paddingHorizontal: 8,
  },

  weekDayText: {
    width: "14.285714%",
    color: "#94A3B8",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "bold",
  },

  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 22,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 26,
  },

  dayCell: {
    width: "14.285714%",
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    position: "relative",
  },

  dayCellInactive: {
    opacity: 0.35,
  },

  dayCellSelected: {
    backgroundColor: "#38BDF8",
  },

  dayCellToday: {
    borderWidth: 1,
    borderColor: "#22C55E",
  },

  dayCellRecurring: {
    borderWidth: 1,
    borderColor: "#A78BFA",
  },

  dayText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  dayTextInactive: {
    color: "#64748B",
  },

  dayTextSelected: {
    color: "#0F172A",
  },

  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    position: "absolute",
    bottom: 7,
    alignSelf: "center",
  },

  dotPending: {
    backgroundColor: "#F97316",
  },

  dotDone: {
    backgroundColor: "#22C55E",
  },

  dotRecurring: {
    backgroundColor: "#A78BFA",
  },

  dayCount: {
    position: "absolute",
    top: 5,
    right: 8,
    color: "#38BDF8",
    fontSize: 10,
    fontWeight: "bold",
  },

  dayCountSelected: {
    color: "#0F172A",
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  selectedDayCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },

  selectedDayTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
    textTransform: "capitalize",
  },

  selectedDaySubtitle: {
    color: "#94A3B8",
    marginTop: 6,
    lineHeight: 20,
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    marginBottom: 14,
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

  createButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    marginTop: 18,
  },

  createButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
  },

  activityCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },

  recurringCard: {
    borderColor: "#A78BFA",
  },

  doneCard: {
    opacity: 0.65,
  },

  activityHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },

  activityTitleBox: {
    flexDirection: "row",
    flex: 1,
  },

  activityStatus: {
    fontSize: 24,
    marginRight: 10,
  },

  activityInfo: {
    flex: 1,
  },

  activityTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
  },

  activityCategory: {
    color: "#94A3B8",
    marginTop: 4,
  },

  editButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
  },

  editButtonText: {
    color: "#38BDF8",
    fontWeight: "bold",
    fontSize: 12,
  },

  activityDetails: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
    gap: 6,
  },

  activityText: {
    color: "#CBD5E1",
    fontSize: 13,
    lineHeight: 18,
  },

  recurringText: {
    color: "#A78BFA",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "bold",
  },

  bottomCreateButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 18,
  },

  bottomCreateButtonText: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "bold",
  },

  legendCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 16,
  },

  legendTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
  },

  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },

  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },

  legendText: {
    color: "#94A3B8",
    fontSize: 13,
  },

  bottomSpace: {
    height: 80,
  },
});