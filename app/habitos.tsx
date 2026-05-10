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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import ToastMessage from "../components/ToastMessage";

type Habito = {
  id: string;
  titulo: string;
  categoria: string;
  sequencia: number;
  ultimoDiaFeito: string | null;
  criadoEm: string;
};

type ToastType = "success" | "error" | "info" | "expense";

export default function Habitos() {
  const router = useRouter();

  const [habitos, setHabitos] = useState<Habito[]>([]);
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  async function carregarHabitos() {
    try {
      const dados = await AsyncStorage.getItem("@orby:habitos");
      const lista: Habito[] = dados ? JSON.parse(dados) : [];
      setHabitos(lista);
    } catch (error) {
      console.log("Erro ao carregar hábitos:", error);
      mostrarToast("Erro ao carregar hábitos.", "error");
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarHabitos();
    }, [])
  );

  async function salvarHabitos(novaLista: Habito[]) {
    await AsyncStorage.setItem("@orby:habitos", JSON.stringify(novaLista));
    setHabitos(novaLista);
  }

  function obterDataHoje() {
    return new Date().toISOString().split("T")[0];
  }

  function habitoFeitoHoje(item: Habito) {
    return item.ultimoDiaFeito === obterDataHoje();
  }

  async function adicionarHabito() {
    if (!titulo.trim()) {
      mostrarToast("Digite o nome do hábito.", "error");
      return;
    }

    const novoHabito: Habito = {
      id: Date.now().toString(),
      titulo: titulo.trim(),
      categoria: categoria.trim() || "Geral",
      sequencia: 0,
      ultimoDiaFeito: null,
      criadoEm: new Date().toISOString(),
    };

    const novaLista = [novoHabito, ...habitos];

    await salvarHabitos(novaLista);

    setTitulo("");
    setCategoria("");

    mostrarToast("Hábito criado com sucesso!", "success");
  }

  async function marcarComoFeito(id: string) {
    const hoje = obterDataHoje();

    const novaLista = habitos.map((item) => {
      if (item.id !== id) {
        return item;
      }

      if (item.ultimoDiaFeito === hoje) {
        return item;
      }

      return {
        ...item,
        sequencia: item.sequencia + 1,
        ultimoDiaFeito: hoje,
      };
    });

    await salvarHabitos(novaLista);
    mostrarToast("Hábito marcado como feito hoje!", "success");
  }

  function excluirHabito(id: string) {
    Alert.alert("Excluir hábito", "Deseja excluir este hábito?", [
      {
        text: "Cancelar",
        style: "cancel",
      },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          const novaLista = habitos.filter((item) => item.id !== id);
          await salvarHabitos(novaLista);
          mostrarToast("Hábito excluído com sucesso.", "success");
        },
      },
    ]);
  }

  const feitosHoje = habitos.filter((item) => habitoFeitoHoje(item)).length;
  const totalHabitos = habitos.length;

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
        keyboardShouldPersistTaps="always"
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/")}
        >
          <Text style={styles.backButtonText}>← Voltar para início</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Metas e Hábitos</Text>

        <Text style={styles.subtitle}>
          Crie hábitos, acompanhe sua sequência e organize sua rotina.
        </Text>

        <View style={styles.summaryCard}>
          <View>
            <Text style={styles.summaryLabel}>Feitos hoje</Text>
            <Text style={styles.summaryNumber}>
              {feitosHoje}/{totalHabitos}
            </Text>
          </View>

          <Text style={styles.summaryIcon}>🔥</Text>
        </View>

        <Text style={styles.sectionTitle}>Novo hábito</Text>

        <View style={styles.formCard}>
          <TextInput
            style={styles.input}
            placeholder="Ex: Estudar 30 minutos"
            placeholderTextColor="#64748B"
            value={titulo}
            onChangeText={setTitulo}
          />

          <TextInput
            style={styles.input}
            placeholder="Categoria Ex: Estudos, saúde, rotina..."
            placeholderTextColor="#64748B"
            value={categoria}
            onChangeText={setCategoria}
          />

          <TouchableOpacity style={styles.button} onPress={adicionarHabito}>
            <Text style={styles.buttonText}>Criar hábito</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Meus hábitos</Text>

        {habitos.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🎯</Text>
            <Text style={styles.emptyTitle}>Nenhum hábito criado</Text>
            <Text style={styles.emptyText}>
              Crie seu primeiro hábito para começar a acompanhar sua evolução.
            </Text>
          </View>
        ) : (
          habitos.map((item) => {
            const feitoHoje = habitoFeitoHoje(item);

            return (
              <View key={item.id} style={styles.habitCard}>
                <View style={styles.habitTop}>
                  <View style={styles.habitInfo}>
                    <Text style={styles.habitTitle}>{item.titulo}</Text>
                    <Text style={styles.habitCategory}>{item.categoria}</Text>
                  </View>

                  <TouchableOpacity onPress={() => excluirHabito(item.id)}>
                    <Text style={styles.delete}>🗑️</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.streakBox}>
                  <Text style={styles.streakText}>
                    🔥 Sequência: {item.sequencia} dia(s)
                  </Text>

                  <Text style={styles.statusText}>
                    {feitoHoje ? "✅ Feito hoje" : "Pendente hoje"}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.doneButton,
                    feitoHoje && styles.doneButtonDisabled,
                  ]}
                  disabled={feitoHoje}
                  onPress={() => marcarComoFeito(item.id)}
                >
                  <Text
                    style={[
                      styles.doneButtonText,
                      feitoHoje && styles.doneButtonTextDisabled,
                    ]}
                  >
                    {feitoHoje ? "Já feito hoje" : "Marcar como feito hoje"}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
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

  summaryCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 22,
    padding: 20,
    marginBottom: 26,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  summaryLabel: {
    color: "#94A3B8",
    fontSize: 14,
  },

  summaryNumber: {
    color: "#38BDF8",
    fontSize: 34,
    fontWeight: "bold",
    marginTop: 4,
  },

  summaryIcon: {
    fontSize: 36,
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  formCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 26,
  },

  input: {
    backgroundColor: "#0F172A",
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    fontSize: 15,
  },

  button: {
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },

  buttonText: {
    color: "#0F172A",
    fontWeight: "bold",
    fontSize: 15,
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
  },

  emptyIcon: {
    fontSize: 36,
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

  habitCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },

  habitTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },

  habitInfo: {
    flex: 1,
  },

  habitTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
  },

  habitCategory: {
    color: "#94A3B8",
    marginTop: 4,
  },

  delete: {
    fontSize: 20,
  },

  streakBox: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
    gap: 6,
  },

  streakText: {
    color: "#FDBA74",
    fontWeight: "bold",
  },

  statusText: {
    color: "#CBD5E1",
  },

  doneButton: {
    backgroundColor: "#22C55E",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 14,
  },

  doneButtonDisabled: {
    backgroundColor: "#334155",
  },

  doneButtonText: {
    color: "#052E16",
    fontWeight: "bold",
  },

  doneButtonTextDisabled: {
    color: "#CBD5E1",
  },
});