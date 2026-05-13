import { useState } from "react";
import {
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import ToastMessage from "../components/ToastMessage";

type OpcaoLembrete = {
  label: string;
  minutos: number;
};

type TipoRepeticao = "nenhuma" | "semanal";

type DiaSemana = {
  label: string;
  valor: number;
};

type ToastType = "success" | "error" | "info" | "expense";

export default function NovaAtividade() {
  const router = useRouter();

  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");

  const [data, setData] = useState(new Date());
  const [mostrarData, setMostrarData] = useState(false);
  const [mostrarHora, setMostrarHora] = useState(false);

  const [repeticao, setRepeticao] = useState<TipoRepeticao>("nenhuma");
  const [diasSemanaSelecionados, setDiasSemanaSelecionados] = useState<
    number[]
  >([new Date().getDay()]);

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

  const diasSemana: DiaSemana[] = [
    { label: "Dom", valor: 0 },
    { label: "Seg", valor: 1 },
    { label: "Ter", valor: 2 },
    { label: "Qua", valor: 3 },
    { label: "Qui", valor: 4 },
    { label: "Sex", valor: 5 },
    { label: "Sáb", valor: 6 },
  ];

  const [lembretesSelecionados, setLembretesSelecionados] = useState<
    OpcaoLembrete[]
  >([opcoesLembrete[0]]);

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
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
      (item) => item.minutos === opcao.minutos,
    );

    if (jaSelecionado) {
      const novaLista = lembretesSelecionados.filter(
        (item) => item.minutos !== opcao.minutos,
      );

      setLembretesSelecionados(novaLista);
      return;
    }

    setLembretesSelecionados([...lembretesSelecionados, opcao]);
  }

  function alternarDiaSemana(dia: number) {
    const jaSelecionado = diasSemanaSelecionados.includes(dia);

    if (jaSelecionado) {
      const novaLista = diasSemanaSelecionados.filter((item) => item !== dia);

      if (novaLista.length === 0) {
        mostrarToast("Selecione pelo menos um dia da semana.", "info");
        return;
      }

      setDiasSemanaSelecionados(novaLista);
      return;
    }

    const novaLista = [...diasSemanaSelecionados, dia].sort((a, b) => a - b);
    setDiasSemanaSelecionados(novaLista);
  }

  function calcularDataNotificacao(dataAtividade: Date, minutosAntes: number) {
    const novaData = new Date(dataAtividade);
    novaData.setMinutes(novaData.getMinutes() - minutosAntes);
    return novaData;
  }

  async function agendarNotificacao(
    tituloAtividade: string,
    dataNotificacao: Date,
    labelLembrete: string,
  ) {
    console.log("Notificação agendada para:", dataNotificacao);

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

  function obterNomeDiaSemana(valor: number) {
    const dia = diasSemana.find((item) => item.valor === valor);
    return dia ? dia.label : "Dia";
  }

  function obterHorarioFormatado(dataAtual: Date) {
    return dataAtual.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function ajustarDataParaProximoDiaSelecionado(
    dataBase: Date,
    diasSelecionados: number[],
  ) {
    const datasPossiveis = diasSelecionados.map((diaSemana) => {
      const novaData = new Date(dataBase);
      const diaAtual = novaData.getDay();

      let diferenca = diaSemana - diaAtual;

      if (diferenca < 0) {
        diferenca += 7;
      }

      novaData.setDate(novaData.getDate() + diferenca);

      return novaData;
    });

    return datasPossiveis.sort((a, b) => a.getTime() - b.getTime())[0];
  }

  async function salvarAtividade() {
    if (!titulo.trim()) {
      mostrarToast("Preencha o título da atividade.", "error");
      return;
    }

    if (lembretesSelecionados.length === 0) {
      mostrarToast("Selecione pelo menos um lembrete.", "error");
      return;
    }

    if (repeticao === "semanal" && diasSemanaSelecionados.length === 0) {
      mostrarToast("Selecione pelo menos um dia da semana.", "error");
      return;
    }

    const permissaoConcedida = await pedirPermissao();

    if (!permissaoConcedida) {
      return;
    }

    const dataFinal =
      repeticao === "semanal"
        ? ajustarDataParaProximoDiaSelecionado(data, diasSemanaSelecionados)
        : data;

    const lembretesValidos = lembretesSelecionados.filter((lembrete) => {
      const dataNotificacao = calcularDataNotificacao(
        dataFinal,
        lembrete.minutos,
      );

      return dataNotificacao > new Date();
    });

    if (lembretesValidos.length === 0) {
      mostrarToast("Todos os horários de notificação já passaram.", "error");
      return;
    }

    try {
      const notificationIds: string[] = [];

      for (const lembrete of lembretesValidos) {
        const dataNotificacao = calcularDataNotificacao(
          dataFinal,
          lembrete.minutos,
        );

        const idNotificacao = await agendarNotificacao(
          titulo.trim(),
          dataNotificacao,
          lembrete.label,
        );

        notificationIds.push(idNotificacao);
      }

      const lembretesOrdenados = [...lembretesValidos].sort(
        (a, b) => b.minutos - a.minutos,
      );

      const primeiroLembrete = lembretesOrdenados[0];

      const novaAtividade = {
        id: Date.now().toString(),
        titulo: titulo.trim(),
        categoria: categoria.trim() || "Sem categoria",
        data: dataFinal.toISOString(),

        lembrete: lembretesOrdenados.map((item) => item.label).join(", "),
        minutosAntes: primeiroLembrete.minutos,

        lembretes: lembretesOrdenados,
        notificationIds,

        concluida: false,

        repeticao,
        diasSemana: repeticao === "semanal" ? diasSemanaSelecionados : [],
        diaSemana:
          repeticao === "semanal" && diasSemanaSelecionados.length === 1
            ? diasSemanaSelecionados[0]
            : null,
        horarioLimite: obterHorarioFormatado(dataFinal),
        atividadeRecorrente: repeticao !== "nenhuma",
      };

      const atividadesSalvas = await AsyncStorage.getItem("@orby:atividades");
      const atividades = atividadesSalvas ? JSON.parse(atividadesSalvas) : [];

      atividades.push(novaAtividade);

      await AsyncStorage.setItem(
        "@orby:atividades",
        JSON.stringify(atividades),
      );

      mostrarToast(
        repeticao === "semanal"
          ? `Atividade semanal salva para: ${diasSemanaSelecionados
              .map((dia) => obterNomeDiaSemana(dia))
              .join(", ")}.`
          : `Atividade salva com ${notificationIds.length} lembrete(s)!`,
        "success",
      );

      setTimeout(() => {
        router.push("/atividades");
      }, 900);
    } catch (error) {
      console.log("Erro ao salvar atividade:", error);
      mostrarToast("Não foi possível salvar a atividade.", "error");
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

  function selecionarRepeticao(tipo: TipoRepeticao) {
    setRepeticao(tipo);

    if (tipo === "semanal" && diasSemanaSelecionados.length === 0) {
      setDiasSemanaSelecionados([data.getDay()]);
    }
  }

  function lembreteEstaSelecionado(opcao: OpcaoLembrete) {
    return lembretesSelecionados.some((item) => item.minutos === opcao.minutos);
  }

  function diasSelecionadosTexto() {
    return diasSemanaSelecionados
      .map((dia) => obterNomeDiaSemana(dia))
      .join(", ");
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
          onPress={() => router.push("/atividades")}
        >
          <Text style={styles.backButtonText}>← Voltar para atividades</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Nova Atividade</Text>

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
          <Text style={styles.text}>⏰ {obterHorarioFormatado(data)}</Text>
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

        <Text style={styles.label}>Repetição</Text>

        <Text style={styles.helperText}>
          Use repetição para tarefas fixas, como entregar algo todo domingo ou
          em vários dias da semana.
        </Text>

        <View style={styles.repeatContainer}>
          <TouchableOpacity
            style={[
              styles.repeatButton,
              repeticao === "nenhuma" && styles.repeatSelected,
            ]}
            onPress={() => selecionarRepeticao("nenhuma")}
          >
            <Text
              style={[
                styles.repeatText,
                repeticao === "nenhuma" && styles.repeatTextSelected,
              ]}
            >
              Nenhuma
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.repeatButton,
              repeticao === "semanal" && styles.repeatSelected,
            ]}
            onPress={() => selecionarRepeticao("semanal")}
          >
            <Text
              style={[
                styles.repeatText,
                repeticao === "semanal" && styles.repeatTextSelected,
              ]}
            >
              Semanal
            </Text>
          </TouchableOpacity>
        </View>

        {repeticao === "semanal" && (
          <View style={styles.weekCard}>
            <Text style={styles.weekTitle}>Repetir toda semana em:</Text>

            <View style={styles.weekDaysContainer}>
              {diasSemana.map((dia) => {
                const selecionado = diasSemanaSelecionados.includes(dia.valor);

                return (
                  <TouchableOpacity
                    key={dia.valor}
                    style={[
                      styles.weekDayButton,
                      selecionado && styles.weekDaySelected,
                    ]}
                    onPress={() => alternarDiaSemana(dia.valor)}
                  >
                    <Text
                      style={[
                        styles.weekDayText,
                        selecionado && styles.weekDayTextSelected,
                      ]}
                    >
                      {selecionado ? "✅ " : ""}
                      {dia.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.weekHint}>
              Dias selecionados: {diasSelecionadosTexto()}
            </Text>

            <Text style={styles.weekHint}>
              Horário limite: {obterHorarioFormatado(data)}
            </Text>
          </View>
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
          <Text style={styles.previewTitle}>Prévia da atividade</Text>

          <Text style={styles.previewText}>
            {titulo.trim() ? titulo.trim() : "Sem título"}
          </Text>

          <Text style={styles.previewText}>
            Próxima data: {data.toLocaleDateString("pt-BR")} às{" "}
            {obterHorarioFormatado(data)}
          </Text>

          <Text style={styles.previewText}>
            Repetição:{" "}
            {repeticao === "semanal"
              ? `Toda semana em ${diasSelecionadosTexto()}`
              : "Não repetir"}
          </Text>

          <Text style={styles.previewText}>
            Lembretes:{" "}
            {lembretesSelecionados.length === 0
              ? "Nenhum lembrete selecionado."
              : lembretesSelecionados.map((item) => item.label).join(", ")}
          </Text>
        </View>

        <TouchableOpacity style={styles.button} onPress={salvarAtividade}>
          <Text style={styles.buttonText}>Salvar Atividade</Text>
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
    marginBottom: 28,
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
    lineHeight: 20,
  },

  repeatContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },

  repeatButton: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: "center",
  },

  repeatSelected: {
    backgroundColor: "#38BDF8",
    borderColor: "#38BDF8",
  },

  repeatText: {
    color: "#CBD5E1",
    fontSize: 15,
    fontWeight: "bold",
  },

  repeatTextSelected: {
    color: "#0F172A",
  },

  weekCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },

  weekTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 12,
  },

  weekDaysContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 12,
  },

  weekDayButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 13,
  },

  weekDaySelected: {
    backgroundColor: "#22C55E",
    borderColor: "#22C55E",
  },

  weekDayText: {
    color: "#CBD5E1",
    fontWeight: "bold",
  },

  weekDayTextSelected: {
    color: "#052E16",
  },

  weekHint: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 4,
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
    marginBottom: 8,
  },

  previewText: {
    color: "#94A3B8",
    lineHeight: 21,
    marginBottom: 4,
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
});
