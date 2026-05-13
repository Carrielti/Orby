import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  TextInput,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import ToastMessage from "../components/ToastMessage";

type TipoRepeticao = "nenhuma" | "semanal";

type Atividade = {
  id: string;
  titulo: string;
  categoria: string;
  data: string;
  lembrete: string;
  minutosAntes: number;
  lembretes?: {
    label: string;
    minutos: number;
  }[];
  notificationIds?: string[];
  concluida: boolean;

  repeticao?: TipoRepeticao;
  diasSemana?: number[];
  diaSemana?: number | null;
  horarioLimite?: string;
  atividadeRecorrente?: boolean;
  atividadeOrigemId?: string;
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

type ToastType = "success" | "error" | "info" | "expense";

type BackupOrby = {
  app: "Orby";
  version: "1.1.0";
  createdAt: string;
  data: {
    atividades: Atividade[];
    financas: Transacao[];
    habitos: Habito[];
    investimentos: Investimento[];
  };
};

const ATIVIDADES_KEY = "@orby:atividades";
const FINANCAS_KEY = "@orby:financas";
const HABITOS_KEY = "@orby:habitos";
const INVESTIMENTOS_KEY = "@orby:investimentos";

export default function Perfil() {
  const router = useRouter();

  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [habitos, setHabitos] = useState<Habito[]>([]);
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [notificacoesAgendadas, setNotificacoesAgendadas] = useState(0);

  const [backupGerado, setBackupGerado] = useState("");
  const [backupImportado, setBackupImportado] = useState("");

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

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
        Array.isArray(listaInvestimentos) ? listaInvestimentos : []
      );

      const notificacoes =
        await Notifications.getAllScheduledNotificationsAsync();

      setNotificacoesAgendadas(notificacoes.length);
    } catch (error) {
      console.log("Erro ao carregar dados do perfil:", error);
      mostrarToast("Erro ao carregar dados do perfil.", "error");
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, [])
  );

  function normalizarAtividadesImportadas(lista: Atividade[]) {
    return lista.map((item) => {
      const atividadeRecorrente =
        item.atividadeRecorrente === true || item.repeticao === "semanal";

      const diasSemanaNormalizados =
        item.diasSemana && item.diasSemana.length > 0
          ? item.diasSemana
          : typeof item.diaSemana === "number"
          ? [item.diaSemana]
          : [];

      return {
        ...item,
        notificationIds: [],
        repeticao: atividadeRecorrente ? "semanal" : "nenhuma",
        diasSemana: atividadeRecorrente ? diasSemanaNormalizados : [],
        diaSemana:
          atividadeRecorrente && diasSemanaNormalizados.length === 1
            ? diasSemanaNormalizados[0]
            : null,
        atividadeRecorrente,
        horarioLimite: item.horarioLimite,
        atividadeOrigemId: item.atividadeOrigemId,
      };
    });
  }

  function normalizarFinancasImportadas(lista: Transacao[]) {
    return lista.map((item) => {
      const receitaParcial =
        item.tipo === "receita_parcial" || item.status === "parcial";

      return {
        ...item,
        tipo: receitaParcial ? ("receita_parcial" as const) : item.tipo,
        status: receitaParcial
          ? ("parcial" as const)
          : item.status || ("realizada" as const),
      };
    });
  }

  async function exportarBackup() {
    try {
      const backup: BackupOrby = {
        app: "Orby",
        version: "1.1.0",
        createdAt: new Date().toISOString(),
        data: {
          atividades,
          financas: transacoes,
          habitos,
          investimentos,
        },
      };

      const textoBackup = JSON.stringify(backup, null, 2);

      setBackupGerado(textoBackup);

      mostrarToast("Backup gerado com sucesso.", "success");
    } catch (error) {
      console.log("Erro ao exportar backup:", error);
      mostrarToast("Erro ao gerar backup.", "error");
    }
  }

  async function copiarBackup() {
    if (!backupGerado.trim()) {
      mostrarToast("Gere um backup antes de copiar.", "error");
      return;
    }

    try {
      await Clipboard.setStringAsync(backupGerado);
      mostrarToast("Backup copiado para a área de transferência.", "success");
    } catch (error) {
      console.log("Erro ao copiar backup:", error);
      mostrarToast("Erro ao copiar backup.", "error");
    }
  }

  function confirmarImportacaoBackup() {
    if (!backupImportado.trim()) {
      mostrarToast("Cole o texto do backup antes de importar.", "error");
      return;
    }

    Alert.alert(
      "Importar backup",
      "Isso substituirá os dados atuais do Orby. As notificações antigas serão canceladas e não serão reagendadas automaticamente. Deseja continuar?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Importar",
          style: "destructive",
          onPress: importarBackup,
        },
      ]
    );
  }

  async function importarBackup() {
    try {
      const backup = JSON.parse(backupImportado);

      if (!backup || backup.app !== "Orby" || !backup.data) {
        mostrarToast("Backup inválido.", "error");
        return;
      }

      const atividadesImportadas = Array.isArray(backup.data.atividades)
        ? normalizarAtividadesImportadas(backup.data.atividades)
        : [];

      const financasImportadas = Array.isArray(backup.data.financas)
        ? normalizarFinancasImportadas(backup.data.financas)
        : [];

      const habitosImportados = Array.isArray(backup.data.habitos)
        ? backup.data.habitos
        : [];

      const investimentosImportados = Array.isArray(backup.data.investimentos)
        ? backup.data.investimentos
        : [];

      await Notifications.cancelAllScheduledNotificationsAsync();

      await AsyncStorage.setItem(
        ATIVIDADES_KEY,
        JSON.stringify(atividadesImportadas)
      );

      await AsyncStorage.setItem(
        FINANCAS_KEY,
        JSON.stringify(financasImportadas)
      );

      await AsyncStorage.setItem(
        HABITOS_KEY,
        JSON.stringify(habitosImportados)
      );

      await AsyncStorage.setItem(
        INVESTIMENTOS_KEY,
        JSON.stringify(investimentosImportados)
      );

      setBackupImportado("");
      await carregarDados();

      mostrarToast("Backup importado com sucesso!", "success");
    } catch (error) {
      console.log("Erro ao importar backup:", error);
      mostrarToast("Não foi possível importar esse backup.", "error");
    }
  }

  async function limparAtividades() {
    Alert.alert(
      "Limpar atividades",
      "Deseja apagar todas as atividades? As notificações agendadas também serão canceladas.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Limpar",
          style: "destructive",
          onPress: async () => {
            try {
              await Notifications.cancelAllScheduledNotificationsAsync();
              await AsyncStorage.removeItem(ATIVIDADES_KEY);
              await carregarDados();

              mostrarToast("Todas as atividades foram apagadas.", "success");
            } catch (error) {
              console.log("Erro ao limpar atividades:", error);
              mostrarToast("Erro ao limpar atividades.", "error");
            }
          },
        },
      ]
    );
  }

  async function limparFinancas() {
    Alert.alert(
      "Limpar finanças",
      "Deseja apagar todo o histórico financeiro, incluindo receitas parciais?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Limpar",
          style: "destructive",
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(FINANCAS_KEY);
              await carregarDados();

              mostrarToast("Todas as transações foram apagadas.", "success");
            } catch (error) {
              console.log("Erro ao limpar finanças:", error);
              mostrarToast("Erro ao limpar finanças.", "error");
            }
          },
        },
      ]
    );
  }

  async function limparHabitos() {
    Alert.alert("Limpar hábitos", "Deseja apagar todos os hábitos e metas?", [
      {
        text: "Cancelar",
        style: "cancel",
      },
      {
        text: "Limpar",
        style: "destructive",
        onPress: async () => {
          try {
            await AsyncStorage.removeItem(HABITOS_KEY);
            await carregarDados();

            mostrarToast("Todos os hábitos foram apagados.", "success");
          } catch (error) {
            console.log("Erro ao limpar hábitos:", error);
            mostrarToast("Erro ao limpar hábitos.", "error");
          }
        },
      },
    ]);
  }

  async function limparInvestimentos() {
    Alert.alert(
      "Limpar investimentos",
      "Deseja apagar todos os investimentos cadastrados?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Limpar",
          style: "destructive",
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(INVESTIMENTOS_KEY);
              await carregarDados();

              mostrarToast("Todos os investimentos foram apagados.", "success");
            } catch (error) {
              console.log("Erro ao limpar investimentos:", error);
              mostrarToast("Erro ao limpar investimentos.", "error");
            }
          },
        },
      ]
    );
  }

  async function cancelarNotificacoes() {
    Alert.alert(
      "Cancelar notificações",
      "Deseja cancelar todas as notificações agendadas?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Cancelar notificações",
          style: "destructive",
          onPress: async () => {
            try {
              await Notifications.cancelAllScheduledNotificationsAsync();
              await carregarDados();

              mostrarToast("Todas as notificações foram canceladas.", "success");
            } catch (error) {
              console.log("Erro ao cancelar notificações:", error);
              mostrarToast("Erro ao cancelar notificações.", "error");
            }
          },
        },
      ]
    );
  }

  async function resetarApp() {
    Alert.alert(
      "Resetar Orby",
      "Isso apagará atividades, finanças, hábitos, investimentos e notificações agendadas. Deseja continuar?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Resetar",
          style: "destructive",
          onPress: async () => {
            try {
              await Notifications.cancelAllScheduledNotificationsAsync();
              await AsyncStorage.removeItem(ATIVIDADES_KEY);
              await AsyncStorage.removeItem(FINANCAS_KEY);
              await AsyncStorage.removeItem(HABITOS_KEY);
              await AsyncStorage.removeItem(INVESTIMENTOS_KEY);
              await carregarDados();

              mostrarToast("O Orby foi resetado com sucesso.", "success");
            } catch (error) {
              console.log("Erro ao resetar app:", error);
              mostrarToast("Erro ao resetar o Orby.", "error");
            }
          },
        },
      ]
    );
  }

  const atividadesRecorrentes = atividades.filter(
    (item) => item.atividadeRecorrente
  ).length;

  const receitasParciais = transacoes.filter(
    (item) => item.tipo === "receita_parcial" || item.status === "parcial"
  ).length;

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

        <Text style={styles.title}>Perfil</Text>

        <Text style={styles.subtitle}>
          Gerencie backup, notificações e dados salvos no Orby.
        </Text>

        <Text style={styles.sectionTitle}>Resumo dos dados</Text>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{atividades.length}</Text>
            <Text style={styles.summaryLabel}>Atividades</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{atividadesRecorrentes}</Text>
            <Text style={styles.summaryLabel}>Recorrentes</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{transacoes.length}</Text>
            <Text style={styles.summaryLabel}>Finanças</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{receitasParciais}</Text>
            <Text style={styles.summaryLabel}>Parciais</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{habitos.length}</Text>
            <Text style={styles.summaryLabel}>Hábitos</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{investimentos.length}</Text>
            <Text style={styles.summaryLabel}>Investimentos</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Backup</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Exportar backup</Text>

          <Text style={styles.cardText}>
            Gere um backup com atividades, recorrências, finanças, receitas
            parciais, hábitos e investimentos. Depois, copie o texto e guarde em
            um local seguro.
          </Text>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={exportarBackup}
          >
            <Text style={styles.secondaryButtonText}>Gerar backup</Text>
          </TouchableOpacity>

          {backupGerado.length > 0 && (
            <>
              <TouchableOpacity
                style={styles.copyButton}
                onPress={copiarBackup}
              >
                <Text style={styles.copyButtonText}>Copiar texto do backup</Text>
              </TouchableOpacity>

              <Text style={styles.backupLabel}>Texto do backup</Text>

              <TextInput
                style={styles.backupBox}
                multiline
                value={backupGerado}
                editable={false}
                selectTextOnFocus
              />
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Importar backup</Text>

          <Text style={styles.cardText}>
            Cole aqui um backup gerado pelo Orby para restaurar seus dados.
            Atividades recorrentes e receitas parciais serão preservadas.
          </Text>

          <TextInput
            style={styles.importBox}
            multiline
            placeholder="Cole o texto do backup aqui..."
            placeholderTextColor="#64748B"
            value={backupImportado}
            onChangeText={setBackupImportado}
          />

          <TouchableOpacity
            style={styles.warningButton}
            onPress={confirmarImportacaoBackup}
          >
            <Text style={styles.warningButtonText}>Importar backup</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Notificações</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lembretes agendados</Text>

          <Text style={styles.cardText}>
            Você possui {notificacoesAgendadas} notificação(ões) agendada(s).
          </Text>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={cancelarNotificacoes}
          >
            <Text style={styles.secondaryButtonText}>
              Cancelar notificações
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Dados do app</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Limpeza de dados</Text>

          <Text style={styles.cardText}>
            Use estas opções apenas se quiser apagar informações salvas no
            dispositivo.
          </Text>

          <TouchableOpacity
            style={styles.warningButton}
            onPress={limparAtividades}
          >
            <Text style={styles.warningButtonText}>Limpar atividades</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.warningButton}
            onPress={limparFinancas}
          >
            <Text style={styles.warningButtonText}>Limpar finanças</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.warningButton} onPress={limparHabitos}>
            <Text style={styles.warningButtonText}>Limpar hábitos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.warningButton}
            onPress={limparInvestimentos}
          >
            <Text style={styles.warningButtonText}>Limpar investimentos</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dangerButton} onPress={resetarApp}>
            <Text style={styles.dangerButtonText}>Resetar Orby</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Sobre o Orby</Text>

          <Text style={styles.infoText}>
            Orby é seu app de organização pessoal para atividades, lembretes,
            hábitos, finanças, receitas parciais e investimentos.
          </Text>

          <Text style={styles.versionText}>Versão 1.1.0</Text>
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

  container: {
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
    marginTop: 8,
    marginBottom: 26,
    lineHeight: 22,
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 24,
  },

  summaryCard: {
    width: "31%",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 16,
    padding: 14,
    minHeight: 78,
  },

  summaryNumber: {
    color: "#38BDF8",
    fontSize: 24,
    fontWeight: "bold",
  },

  summaryLabel: {
    color: "#CBD5E1",
    fontSize: 12,
    marginTop: 4,
  },

  card: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 22,
  },

  cardTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
  },

  cardText: {
    color: "#94A3B8",
    lineHeight: 20,
    marginBottom: 16,
  },

  secondaryButton: {
    backgroundColor: "#38BDF8",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },

  secondaryButtonText: {
    color: "#0F172A",
    fontWeight: "bold",
    fontSize: 15,
  },

  copyButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 12,
  },

  copyButtonText: {
    color: "#38BDF8",
    fontWeight: "bold",
  },

  warningButton: {
    backgroundColor: "#334155",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },

  warningButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  dangerButton: {
    backgroundColor: "#EF4444",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 4,
  },

  dangerButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  backupLabel: {
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "bold",
    marginTop: 16,
    marginBottom: 8,
  },

  backupBox: {
    minHeight: 150,
    backgroundColor: "#0F172A",
    color: "#CBD5E1",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 14,
    padding: 12,
    textAlignVertical: "top",
    fontSize: 12,
  },

  importBox: {
    minHeight: 140,
    backgroundColor: "#0F172A",
    color: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 14,
    padding: 12,
    textAlignVertical: "top",
    fontSize: 13,
    marginBottom: 14,
  },

  infoCard: {
    backgroundColor: "#020617",
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 20,
    padding: 18,
    marginTop: 4,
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
  },

  versionText: {
    color: "#64748B",
    marginTop: 14,
    fontSize: 13,
  },

  bottomSpace: {
    height: 80,
  },
});