import { useEffect, useState } from "react";
import {
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import ToastMessage from "../components/ToastMessage";

type OpcaoLembrete = {
  label: string;
  minutos: number;
};

type Atividade = {
  id: string;
  titulo: string;
  categoria: string;
  data: string;

  // Campos antigos
  lembrete: string;
  minutosAntes: number;

  // Campos novos
  lembretes?: OpcaoLembrete[];
  notificationIds?: string[];

  concluida: boolean;
};

type ToastType = "success" | "error" | "info" | "expense";

export default function EditarAtividade() {
  const router = useRouter();
  const { id } = useLocalSearchParams();

  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [data, setData] = useState(new Date());

  const [mostrarData, setMostrarData] = useState(false);
  const [mostrarHora, setMostrarHora] = useState(false);

  const [concluida, setConcluida] = useState(false);
  const [atividadeOriginal, setAtividadeOriginal] = useState<Atividade | null>(
    null
  );

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  const opcoesLembrete: OpcaoLembrete[] = [
    { label: "1 min", minutos: 1 },
    { label: "5 min", minutos: 5 },
    { label: "10 min", minutos: 10 },
    { label: "15 min", minutos: 15 },
    { label: "30 min", minutos: 30 },
    { label: "1 hora", minutos: 60 },
    { label: "2 horas", minutos: 120 },
    { label: "1 dia", minutos: 1440 },
    { label: "2 dias", minutos: 2880 },
  ];

  const [lembretesSelecionados, setLembretesSelecionados] = useState<
    OpcaoLembrete[]
  >([opcoesLembrete[0]]);

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  useEffect(() => {
    carregarAtividade();
  }, []);

  async function carregarAtividade() {
    try {
      const dados = await AsyncStorage.getItem("@orby:atividades");
      const lista: Atividade[] = dados ? JSON.parse(dados) : [];

      const atividadeEncontrada = lista.find((item) => item.id === id);

      if (!atividadeEncontrada) {
        mostrarToast("Atividade não encontrada.", "error");

        setTimeout(() => {
          router.back();
        }, 900);

        return;
      }

      setAtividadeOriginal(atividadeEncontrada);

      setTitulo(atividadeEncontrada.titulo);
      setCategoria(atividadeEncontrada.categoria);
      setData(new Date(atividadeEncontrada.data));
      setConcluida(atividadeEncontrada.concluida);

      if (
        atividadeEncontrada.lembretes &&
        atividadeEncontrada.lembretes.length > 0
      ) {
        setLembretesSelecionados(atividadeEncontrada.lembretes);
        return;
      }

      const lembreteAntigo = opcoesLembrete.find(
        (item) => item.minutos === atividadeEncontrada.minutosAntes
      );

      if (lembreteAntigo) {
        setLembretesSelecionados([lembreteAntigo]);
      }
    } catch (error) {
      console.log("Erro ao carregar atividade:", error);
      mostrarToast("Erro ao carregar atividade.", "error");
    }
  }

  async function pedirPermissao() {
    const { status } = await Notifications.requestPermissionsAsync();

    if (status !== "granted") {
      mostrarToast("Permissão para notificações não concedida.", "error");
      return false;
    }

    return true;
  }

  function alternarLembrete(opcao: OpcaoLembrete) {
    const jaSelecionado = lembretesSelecionados.some(
      (item) => item.minutos === opcao.minutos
    );

    if (jaSelecionado) {
      const novaLista = lembretesSelecionados.filter(
        (item) => item.minutos !== opcao.minutos
      );

      setLembretesSelecionados(novaLista);
      return;
    }

    setLembretesSelecionados([...lembretesSelecionados, opcao]);
  }

  function lembreteEstaSelecionado(opcao: OpcaoLembrete) {
    return lembretesSelecionados.some((item) => item.minutos === opcao.minutos);
  }

  function calcularDataNotificacao(dataAtividade: Date, minutosAntes: number) {
    const novaData = new Date(dataAtividade);
    novaData.setMinutes(novaData.getMinutes() - minutosAntes);
    return novaData;
  }

  async function cancelarNotificacoesAntigas() {
    if (!atividadeOriginal?.notificationIds) {
      return;
    }

    for (const notificationId of atividadeOriginal.notificationIds) {
      try {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
      } catch (error) {
        console.log("Erro ao cancelar notificação antiga:", error);
        mostrarToast("Erro ao cancelar uma notificação antiga.", "error");
      }
    }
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

  async function salvarEdicao() {
    if (!titulo.trim()) {
      mostrarToast("Preencha o título da atividade.", "error");
      return;
    }

    if (lembretesSelecionados.length === 0) {
      mostrarToast("Selecione pelo menos um lembrete.", "error");
      return;
    }

    try {
      const dados = await AsyncStorage.getItem("@orby:atividades");
      const lista: Atividade[] = dados ? JSON.parse(dados) : [];

      await cancelarNotificacoesAntigas();

      let lembretesValidos: OpcaoLembrete[] = [];
      let notificationIds: string[] = [];

      if (!concluida) {
        lembretesValidos = lembretesSelecionados.filter((lembrete) => {
          const dataNotificacao = calcularDataNotificacao(
            data,
            lembrete.minutos
          );

          return dataNotificacao > new Date();
        });

        if (lembretesValidos.length > 0) {
          const permissaoConcedida = await pedirPermissao();

          if (!permissaoConcedida) {
            return;
          }

          for (const lembrete of lembretesValidos) {
            const dataNotificacao = calcularDataNotificacao(
              data,
              lembrete.minutos
            );

            const idNotificacao = await agendarNotificacao(
              titulo.trim(),
              dataNotificacao,
              lembrete.label
            );

            notificationIds.push(idNotificacao);
          }
        }
      }

      const lembretesOrdenados = [...lembretesSelecionados].sort(
        (a, b) => b.minutos - a.minutos
      );

      const lembretesValidosOrdenados = [...lembretesValidos].sort(
        (a, b) => b.minutos - a.minutos
      );

      const primeiroLembrete =
        lembretesValidosOrdenados[0] || lembretesOrdenados[0];

      const novaLista = lista.map((item) =>
        item.id === id
          ? {
              ...item,
              titulo: titulo.trim(),
              categoria: categoria.trim() || "Sem categoria",
              data: data.toISOString(),

              // Campos antigos mantidos para compatibilidade:
              lembrete: lembretesOrdenados.map((item) => item.label).join(", "),
              minutosAntes: primeiroLembrete.minutos,

              // Campos novos:
              lembretes: lembretesOrdenados,
              notificationIds,

              concluida,
            }
          : item
      );

      await AsyncStorage.setItem("@orby:atividades", JSON.stringify(novaLista));

      mostrarToast(
        concluida
          ? "Atividade atualizada sem novos lembretes."
          : `Atividade atualizada com ${notificationIds.length} lembrete(s)!`,
        "success"
      );

      setTimeout(() => {
        router.push("/atividades");
      }, 900);
    } catch (error) {
      console.log("Erro ao salvar edição:", error);
      mostrarToast("Não foi possível salvar a edição.", "error");
    }
  }

  function alterarData(selectedDate: Date) {
    const novaData = new Date(data);

    novaData.setFullYear(selectedDate.getFullYear());
    novaData.setMonth(selectedDate.getMonth());
    novaData.setDate(selectedDate.getDate());

    setData(novaData);
  }

  function alterarHora(selectedTime: Date) {
    const novaData = new Date(data);

    novaData.setHours(selectedTime.getHours());
    novaData.setMinutes(selectedTime.getMinutes());
    novaData.setSeconds(0);

    setData(novaData);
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
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Editar Atividade</Text>

        <Text style={styles.subtitle}>
          Atualize as informações da sua tarefa e reagende seus lembretes.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Título da atividade"
          placeholderTextColor="#64748B"
          value={titulo}
          onChangeText={setTitulo}
        />

        <TextInput
          style={styles.input}
          placeholder="Categoria"
          placeholderTextColor="#64748B"
          value={categoria}
          onChangeText={setCategoria}
        />

        <TouchableOpacity
          style={styles.inputButton}
          onPress={() => setMostrarData(true)}
        >
          <Text style={styles.text}>📅 {data.toLocaleDateString("pt-BR")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.inputButton}
          onPress={() => setMostrarHora(true)}
        >
          <Text style={styles.text}>
            ⏰{" "}
            {data.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </TouchableOpacity>

        {mostrarData && (
          <DateTimePicker
            value={data}
            mode="date"
            display="default"
            onChange={(event, selectedDate) => {
              setMostrarData(false);

              if (selectedDate) {
                alterarData(selectedDate);
              }
            }}
          />
        )}

        {mostrarHora && (
          <DateTimePicker
            value={data}
            mode="time"
            display="default"
            onChange={(event, selectedTime) => {
              setMostrarHora(false);

              if (selectedTime) {
                alterarHora(selectedTime);
              }
            }}
          />
        )}

        <Text style={styles.label}>Quando deseja ser notificado?</Text>

        <Text style={styles.helperText}>
          Você pode selecionar mais de um lembrete.
        </Text>

        <View style={styles.optionsContainer}>
          {opcoesLembrete.map((opcao) => {
            const selecionado = lembreteEstaSelecionado(opcao);

            return (
              <TouchableOpacity
                key={opcao.label}
                style={[
                  styles.optionButton,
                  selecionado && styles.optionSelected,
                ]}
                onPress={() => alternarLembrete(opcao)}
              >
                <Text
                  style={[
                    styles.optionText,
                    selecionado && styles.optionTextSelected,
                  ]}
                >
                  {selecionado ? "✅ " : ""}
                  {opcao.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.previewCard}>
          <Text style={styles.previewTitle}>Lembretes selecionados</Text>

          <Text style={styles.previewText}>
            {lembretesSelecionados.length === 0
              ? "Nenhum lembrete selecionado."
              : lembretesSelecionados.map((item) => item.label).join(", ")}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.statusButton, concluida && styles.statusButtonActive]}
          onPress={() => {
            setConcluida(!concluida);
            mostrarToast(
              concluida
                ? "Atividade marcada como pendente."
                : "Atividade marcada como concluída.",
              concluida ? "info" : "success"
            );
          }}
        >
          <Text
            style={[
              styles.statusButtonText,
              concluida && styles.statusButtonTextActive,
            ]}
          >
            {concluida ? "✅ Atividade concluída" : "Marcar como concluída"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={salvarEdicao}>
          <Text style={styles.buttonText}>Salvar Alterações</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
        >
          <Text style={styles.cancelButtonText}>Cancelar</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  container: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 90,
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
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 22,
  },

  input: {
    backgroundColor: "#1E293B",
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 16,
    fontSize: 16,
  },

  inputButton: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 16,
  },

  text: {
    color: "#FFFFFF",
    fontSize: 16,
  },

  label: {
    color: "#CBD5E1",
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 6,
    marginBottom: 6,
  },

  helperText: {
    color: "#94A3B8",
    fontSize: 14,
    marginBottom: 16,
  },

  optionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },

  optionButton: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 22,
  },

  optionSelected: {
    backgroundColor: "#38BDF8",
    borderColor: "#38BDF8",
  },

  optionText: {
    color: "#CBD5E1",
    fontSize: 15,
    fontWeight: "700",
  },

  optionTextSelected: {
    color: "#0F172A",
  },

  previewCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },

  previewTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 6,
  },

  previewText: {
    color: "#94A3B8",
    lineHeight: 20,
  },

  statusButton: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 14,
  },

  statusButtonActive: {
    backgroundColor: "#22C55E",
    borderColor: "#22C55E",
  },

  statusButtonText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  statusButtonTextActive: {
    color: "#052E16",
  },

  button: {
    backgroundColor: "#38BDF8",
    paddingVertical: 18,
    borderRadius: 18,
    alignItems: "center",
    marginTop: 4,
  },

  buttonText: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "bold",
  },

  cancelButton: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: "center",
    marginTop: 12,
  },

  cancelButtonText: {
    color: "#CBD5E1",
    fontSize: 15,
    fontWeight: "bold",
  },
});