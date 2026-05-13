import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
} from "react-native";
import { Link, useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import ToastMessage from "../components/ToastMessage";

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

type ToastType = "success" | "error" | "info" | "expense";

const ATIVIDADES_KEY = "@orby:atividades";

export default function Atividades() {
  const router = useRouter();

  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [filtro, setFiltro] = useState("todas");

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  function criarDataAtividade(dataISO: string) {
    if (dataISO.includes("T")) {
      return new Date(dataISO);
    }

    const [ano, mes, dia] = dataISO.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
  }

  function ordenarAtividades(lista: Atividade[]) {
    return [...lista].sort((a: Atividade, b: Atividade) => {
      return (
        criarDataAtividade(a.data).getTime() -
        criarDataAtividade(b.data).getTime()
      );
    });
  }

  async function carregarAtividades() {
    try {
      const dados = await AsyncStorage.getItem(ATIVIDADES_KEY);
      const lista: Atividade[] = dados ? JSON.parse(dados) : [];

      setAtividades(ordenarAtividades(Array.isArray(lista) ? lista : []));
    } catch (error) {
      console.log("Erro ao carregar atividades:", error);
      mostrarToast("Erro ao carregar atividades.", "error");
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarAtividades();
    }, [])
  );

  async function salvarLista(novaLista: Atividade[]) {
    try {
      const listaOrdenada = ordenarAtividades(novaLista);

      await AsyncStorage.setItem(ATIVIDADES_KEY, JSON.stringify(listaOrdenada));
      setAtividades(listaOrdenada);
    } catch (error) {
      console.log("Erro ao salvar atividades:", error);
      mostrarToast("Erro ao salvar atividades.", "error");
    }
  }

  async function cancelarNotificacoesDaAtividade(item: Atividade) {
    if (!item.notificationIds || item.notificationIds.length === 0) {
      return;
    }

    for (const notificationId of item.notificationIds) {
      try {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
      } catch (error) {
        console.log("Erro ao cancelar notificação:", error);
        mostrarToast("Erro ao cancelar uma notificação.", "error");
      }
    }
  }

  function calcularDataNotificacao(dataAtividade: Date, minutosAntes: number) {
    const novaData = new Date(dataAtividade);
    novaData.setMinutes(novaData.getMinutes() - minutosAntes);
    return novaData;
  }

  async function agendarNotificacao(
    tituloAtividade: string,
    dataNotificacao: Date,
    labelLembrete: string
  ) {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "⏰ Lembrete Orby",
        body: `${tituloAtividade} • ${labelLembrete} antes`,
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: dataNotificacao,
        channelId: "default",
      },
    });

    return notificationId;
  }

  async function agendarNotificacoesParaAtividade(
    atividade: Atividade,
    dataAtividade: Date
  ) {
    const lembretesBase =
      atividade.lembretes && atividade.lembretes.length > 0
        ? atividade.lembretes
        : [
            {
              label: atividade.lembrete || "1 min",
              minutos: atividade.minutosAntes || 1,
            },
          ];

    const lembretesValidos = lembretesBase.filter((lembrete) => {
      const dataNotificacao = calcularDataNotificacao(
        dataAtividade,
        lembrete.minutos
      );

      return dataNotificacao > new Date();
    });

    const notificationIds: string[] = [];

    for (const lembrete of lembretesValidos) {
      const dataNotificacao = calcularDataNotificacao(
        dataAtividade,
        lembrete.minutos
      );

      const idNotificacao = await agendarNotificacao(
        atividade.titulo,
        dataNotificacao,
        lembrete.label
      );

      notificationIds.push(idNotificacao);
    }

    return {
      lembretesValidos,
      notificationIds,
    };
  }

  function obterDiasSemanaDaAtividade(item: Atividade) {
    if (item.diasSemana && item.diasSemana.length > 0) {
      return item.diasSemana;
    }

    if (typeof item.diaSemana === "number") {
      return [item.diaSemana];
    }

    return [criarDataAtividade(item.data).getDay()];
  }

  function calcularProximaDataRecorrente(item: Atividade) {
    const dataAtual = criarDataAtividade(item.data);
    const diasSemana = obterDiasSemanaDaAtividade(item);

    const datasPossiveis = diasSemana.map((diaSemana) => {
      const novaData = new Date(dataAtual);
      const diaAtual = novaData.getDay();

      let diferenca = diaSemana - diaAtual;

      if (diferenca <= 0) {
        diferenca += 7;
      }

      novaData.setDate(novaData.getDate() + diferenca);

      return novaData;
    });

    return datasPossiveis.sort((a, b) => a.getTime() - b.getTime())[0];
  }

  function atividadeJaExisteNaData(
    lista: Atividade[],
    atividadeBase: Atividade,
    novaData: Date
  ) {
    const dataAlvo = novaData.toISOString();

    return lista.some((item) => {
      const mesmaOrigem =
        item.atividadeOrigemId === atividadeBase.id ||
        item.atividadeOrigemId === atividadeBase.atividadeOrigemId;

      const mesmoTitulo = item.titulo === atividadeBase.titulo;
      const mesmaData =
        criarDataAtividade(item.data).getTime() ===
        criarDataAtividade(dataAlvo).getTime();

      return mesmaOrigem && mesmoTitulo && mesmaData;
    });
  }

  async function criarProximaOcorrencia(item: Atividade, listaBase: Atividade[]) {
    const proximaData = calcularProximaDataRecorrente(item);

    if (atividadeJaExisteNaData(listaBase, item, proximaData)) {
      return null;
    }

    const { lembretesValidos, notificationIds } =
      await agendarNotificacoesParaAtividade(item, proximaData);

    const lembretesOrdenados = [...lembretesValidos].sort(
      (a, b) => b.minutos - a.minutos
    );

    const primeiroLembrete =
      lembretesOrdenados.length > 0
        ? lembretesOrdenados[0]
        : {
            label: item.lembrete || "Sem lembrete",
            minutos: item.minutosAntes || 0,
          };

    const origemId = item.atividadeOrigemId || item.id;

    const novaAtividade: Atividade = {
      ...item,
      id: Date.now().toString(),
      data: proximaData.toISOString(),
      concluida: false,
      notificationIds,
      lembretes:
        lembretesOrdenados.length > 0 ? lembretesOrdenados : item.lembretes,
      lembrete:
        lembretesOrdenados.length > 0
          ? lembretesOrdenados.map((lembrete) => lembrete.label).join(", ")
          : item.lembrete,
      minutosAntes: primeiroLembrete.minutos,
      atividadeOrigemId: origemId,
      atividadeRecorrente: true,
      repeticao: item.repeticao || "semanal",
      diasSemana: obterDiasSemanaDaAtividade(item),
      diaSemana: null,
      horarioLimite: item.horarioLimite,
    };

    return novaAtividade;
  }

  async function alternarConclusao(id: string) {
    const atividadeSelecionada = atividades.find((item) => item.id === id);

    if (!atividadeSelecionada) {
      mostrarToast("Atividade não encontrada.", "error");
      return;
    }

    const vaiConcluir = !atividadeSelecionada.concluida;

    if (vaiConcluir) {
      await cancelarNotificacoesDaAtividade(atividadeSelecionada);
    }

    let novaLista = atividades.map((item) =>
      item.id === id
        ? {
            ...item,
            concluida: !item.concluida,
            notificationIds: vaiConcluir ? [] : item.notificationIds,
          }
        : item
    );

    let proximaCriada = false;

    if (
      vaiConcluir &&
      atividadeSelecionada.atividadeRecorrente &&
      atividadeSelecionada.repeticao === "semanal"
    ) {
      const proximaOcorrencia = await criarProximaOcorrencia(
        atividadeSelecionada,
        novaLista
      );

      if (proximaOcorrencia) {
        novaLista = [...novaLista, proximaOcorrencia];
        proximaCriada = true;
      }
    }

    await salvarLista(novaLista);

    if (vaiConcluir && proximaCriada) {
      mostrarToast(
        "Atividade concluída! Próxima ocorrência criada automaticamente.",
        "success"
      );
      return;
    }

    mostrarToast(
      vaiConcluir
        ? "Atividade concluída e lembretes cancelados!"
        : "Conclusão desmarcada.",
      vaiConcluir ? "success" : "info"
    );
  }

  function editarAtividade(id: string) {
    router.push({
      pathname: "/editar-atividade",
      params: { id },
    });
  }

  function excluirAtividade(id: string) {
    Alert.alert("Excluir atividade", "Deseja excluir esta atividade?", [
      {
        text: "Cancelar",
        style: "cancel",
      },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          const atividadeSelecionada = atividades.find((item) => item.id === id);

          if (atividadeSelecionada) {
            await cancelarNotificacoesDaAtividade(atividadeSelecionada);
          }

          const novaLista = atividades.filter((item) => item.id !== id);
          await salvarLista(novaLista);

          mostrarToast(
            "Atividade e lembretes removidos com sucesso.",
            "success"
          );
        },
      },
    ]);
  }

  function formatarData(dataISO: string) {
    const data = criarDataAtividade(dataISO);

    return (
      data.toLocaleDateString("pt-BR") +
      " às " +
      data.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }

  function estaAtrasada(item: Atividade) {
    return !item.concluida && criarDataAtividade(item.data) < new Date();
  }

  function obterTextoLembretes(item: Atividade) {
    if (item.lembretes && item.lembretes.length > 0) {
      return item.lembretes.map((lembrete) => lembrete.label).join(", ");
    }

    return item.lembrete || "Sem lembrete";
  }

  function quantidadeLembretes(item: Atividade) {
    if (item.notificationIds && item.notificationIds.length > 0) {
      return item.notificationIds.length;
    }

    if (item.lembretes && item.lembretes.length > 0) {
      return item.lembretes.length;
    }

    return item.lembrete ? 1 : 0;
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

    return `🔁 Repete semanalmente: ${dias}`;
  }

  function filtrarLista(lista: Atividade[]) {
    const hoje = new Date();

    if (filtro === "hoje") {
      return lista.filter((item) => {
        const data = criarDataAtividade(item.data);

        return (
          data.getDate() === hoje.getDate() &&
          data.getMonth() === hoje.getMonth() &&
          data.getFullYear() === hoje.getFullYear()
        );
      });
    }

    if (filtro === "atrasadas") {
      return lista.filter(
        (item) => !item.concluida && criarDataAtividade(item.data) < hoje
      );
    }

    if (filtro === "concluidas") {
      return lista.filter((item) => item.concluida);
    }

    if (filtro === "recorrentes") {
      return lista.filter((item) => item.atividadeRecorrente);
    }

    return lista;
  }

  const listaFiltrada = filtrarLista(atividades);

  function renderHeader() {
    return (
      <View>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Atividades</Text>
          <Text style={styles.subtitle}>
            Organize seus prazos, tarefas, lembretes e atividades recorrentes.
          </Text>
        </View>

        <Link href="/nova-atividade" asChild>
          <TouchableOpacity style={styles.button}>
            <Text style={styles.buttonText}>+ Nova Atividade</Text>
          </TouchableOpacity>
        </Link>

        <View style={styles.resumoContainer}>
          <View style={styles.resumoCard}>
            <Text style={styles.resumoNumero}>{atividades.length}</Text>
            <Text style={styles.resumoTexto}>Total</Text>
          </View>

          <View style={styles.resumoCard}>
            <Text style={styles.resumoNumero}>
              {atividades.filter((item) => item.concluida).length}
            </Text>
            <Text style={styles.resumoTexto}>Concluídas</Text>
          </View>

          <View style={styles.resumoCard}>
            <Text style={[styles.resumoNumero, styles.numeroAlerta]}>
              {atividades.filter((item) => estaAtrasada(item)).length}
            </Text>
            <Text style={styles.resumoTexto}>Atrasadas</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Filtros</Text>

        <View style={styles.filtros}>
          {[
            { key: "todas", label: "Todas" },
            { key: "hoje", label: "Hoje" },
            { key: "atrasadas", label: "Atrasadas" },
            { key: "concluidas", label: "Concluídas" },
            { key: "recorrentes", label: "Recorrentes" },
          ].map((item) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => setFiltro(item.key)}
              style={[
                styles.filtroBtn,
                filtro === item.key && styles.filtroAtivo,
              ]}
            >
              <Text
                style={[
                  styles.filtroTexto,
                  filtro === item.key && styles.filtroTextoAtivo,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Lista de atividades</Text>
      </View>
    );
  }

  function renderEmpty() {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>📭</Text>
        <Text style={styles.emptyTitle}>Nenhuma atividade encontrada</Text>
        <Text style={styles.emptyText}>
          Nada encontrado para esse filtro. Crie uma nova atividade para começar
          a organizar sua rotina.
        </Text>

        <Link href="/nova-atividade" asChild>
          <TouchableOpacity style={styles.emptyButton}>
            <Text style={styles.emptyButtonText}>Criar atividade</Text>
          </TouchableOpacity>
        </Link>
      </View>
    );
  }

  function renderAtividade({ item }: { item: Atividade }) {
    const atrasada = estaAtrasada(item);
    const totalLembretes = quantidadeLembretes(item);
    const textoRecorrencia = obterTextoRecorrencia(item);

    return (
      <View
        style={[
          styles.card,
          item.concluida && styles.cardConcluida,
          atrasada && styles.cardAtrasada,
          item.atividadeRecorrente && styles.cardRecorrente,
        ]}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitleArea}>
            <Text style={styles.statusIcon}>
              {item.concluida ? "✅" : atrasada ? "⚠️" : "🕒"}
            </Text>

            <View style={styles.cardTitleBox}>
              <Text style={styles.cardTitle}>{item.titulo}</Text>
              <Text style={styles.cardCategoria}>
                {item.categoria || "Sem categoria"}
              </Text>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={() => editarAtividade(item.id)}>
              <Text style={styles.edit}>✏️</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => excluirAtividade(item.id)}>
              <Text style={styles.delete}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.cardText}>📅 {formatarData(item.data)}</Text>

          <Text style={styles.cardText}>
            🔔 Lembretes: {obterTextoLembretes(item)}
          </Text>

          <Text style={styles.cardText}>
            📲 Notificações agendadas: {totalLembretes}
          </Text>

          {textoRecorrencia.length > 0 && (
            <Text style={styles.recurringText}>{textoRecorrencia}</Text>
          )}

          {item.horarioLimite && item.atividadeRecorrente && (
            <Text style={styles.recurringText}>
              ⏰ Horário limite: {item.horarioLimite}
            </Text>
          )}
        </View>

        {atrasada && <Text style={styles.atrasado}>⚠️ Atividade atrasada</Text>}

        <TouchableOpacity
          style={[styles.doneButton, item.concluida && styles.doneActive]}
          onPress={() => alternarConclusao(item.id)}
        >
          <Text
            style={[styles.doneText, item.concluida && styles.doneTextActive]}
          >
            {item.concluida
              ? "Desmarcar conclusão"
              : item.atividadeRecorrente
              ? "Concluir e criar próxima"
              : "Concluir atividade"}
          </Text>
        </TouchableOpacity>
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

      <FlatList
        data={listaFiltrada}
        keyExtractor={(item) => item.id}
        renderItem={renderAtividade}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 150,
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

  header: {
    marginBottom: 20,
  },

  title: {
    color: "#FFFFFF",
    fontSize: 36,
    fontWeight: "bold",
  },

  subtitle: {
    color: "#94A3B8",
    fontSize: 16,
    marginTop: 8,
    lineHeight: 22,
  },

  button: {
    backgroundColor: "#38BDF8",
    paddingVertical: 18,
    borderRadius: 18,
    alignItems: "center",
    marginBottom: 18,
  },

  buttonText: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "bold",
  },

  resumoContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 24,
  },

  resumoCard: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 14,
  },

  resumoNumero: {
    color: "#38BDF8",
    fontSize: 24,
    fontWeight: "bold",
  },

  numeroAlerta: {
    color: "#F97316",
  },

  resumoTexto: {
    color: "#CBD5E1",
    marginTop: 4,
    fontSize: 13,
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
  },

  filtros: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 24,
  },

  filtroBtn: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 18,
  },

  filtroAtivo: {
    backgroundColor: "#38BDF8",
    borderColor: "#38BDF8",
  },

  filtroTexto: {
    color: "#CBD5E1",
    fontWeight: "bold",
    fontSize: 13,
  },

  filtroTextoAtivo: {
    color: "#0F172A",
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    padding: 22,
    borderRadius: 20,
    alignItems: "center",
    marginTop: 4,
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
    textAlign: "center",
  },

  emptyText: {
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },

  emptyButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    marginTop: 18,
  },

  emptyButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
  },

  card: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    padding: 18,
    borderRadius: 20,
    marginBottom: 14,
  },

  cardConcluida: {
    opacity: 0.65,
  },

  cardAtrasada: {
    borderColor: "#EF4444",
  },

  cardRecorrente: {
    borderColor: "#38BDF8",
  },

  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  cardTitleArea: {
    flexDirection: "row",
    flex: 1,
    marginRight: 10,
  },

  statusIcon: {
    fontSize: 24,
    marginRight: 10,
  },

  cardTitleBox: {
    flex: 1,
  },

  cardTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  cardCategoria: {
    color: "#94A3B8",
    marginTop: 4,
  },

  actions: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
  },

  edit: {
    fontSize: 20,
  },

  delete: {
    fontSize: 20,
  },

  infoBox: {
    backgroundColor: "#0F172A",
    padding: 14,
    borderRadius: 14,
    marginTop: 16,
    gap: 6,
  },

  cardText: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 20,
  },

  recurringText: {
    color: "#38BDF8",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "bold",
  },

  atrasado: {
    color: "#F87171",
    marginTop: 12,
    fontWeight: "bold",
  },

  doneButton: {
    marginTop: 14,
    backgroundColor: "#334155",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },

  doneActive: {
    backgroundColor: "#22C55E",
  },

  doneText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  doneTextActive: {
    color: "#052E16",
  },
});