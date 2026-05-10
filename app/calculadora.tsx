import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ToastMessage from "../components/ToastMessage";

type HistoricoItem = {
  id: string;
  expressao: string;
  resultado: string;
};

type Transacao = {
  id: string;
  tipo: "entrada" | "gasto";
  descricao: string;
  categoria: string;
  valor: number;
  data: string;
};

type ToastType = "success" | "error" | "info" | "expense";

export default function Calculadora() {
  const router = useRouter();

  const [expressao, setExpressao] = useState("");
  const [resultado, setResultado] = useState("0");
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);

  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<ToastType>("info");

  const botoes = [
    "C",
    "⌫",
    "%",
    "÷",
    "7",
    "8",
    "9",
    "×",
    "4",
    "5",
    "6",
    "-",
    "1",
    "2",
    "3",
    "+",
    "0",
    "00",
    ",",
    "=",
  ];

  function mostrarToast(message: string, type: ToastType = "info") {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  function adicionarValor(valor: string) {
    if (valor === "C") {
      limpar();
      return;
    }

    if (valor === "⌫") {
      apagar();
      return;
    }

    if (valor === "=") {
      calcular();
      return;
    }

    setExpressao((atual) => atual + valor);
  }

  function limpar() {
    setExpressao("");
    setResultado("0");
  }

  function limparHistorico() {
    setHistorico([]);
    mostrarToast("Histórico da calculadora limpo.", "info");
  }

  function apagar() {
    setExpressao((atual) => atual.slice(0, -1));
  }

  function prepararExpressao(texto: string) {
    return texto
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/,/g, ".")
      .replace(/%/g, "/100");
  }

  function calcular() {
    if (!expressao.trim()) {
      mostrarToast("Digite uma conta antes de calcular.", "error");
      return;
    }

    try {
      const expressaoPreparada = prepararExpressao(expressao);

      if (!/^[0-9+\-*/().\s]+$/.test(expressaoPreparada)) {
        throw new Error("Expressão inválida");
      }

      const calculo = Function(
        `"use strict"; return (${expressaoPreparada})`
      )();

      if (!isFinite(calculo)) {
        throw new Error("Resultado inválido");
      }

      const resultadoFormatado = Number(calculo).toLocaleString("pt-BR", {
        maximumFractionDigits: 2,
      });

      setResultado(resultadoFormatado);

      const novoItem: HistoricoItem = {
        id: Date.now().toString(),
        expressao,
        resultado: resultadoFormatado,
      };

      setHistorico((atual) => [novoItem, ...atual].slice(0, 5));

      mostrarToast("Cálculo realizado com sucesso!", "success");
    } catch (error) {
      setResultado("Erro");
      mostrarToast("Não foi possível calcular essa expressão.", "error");
    }
  }

  function converterResultadoParaNumero() {
    if (!resultado || resultado === "0" || resultado === "Erro") {
      return null;
    }

    const numero = Number(
      resultado
        .replace(/\./g, "")
        .replace(",", ".")
        .replace(/[^\d.-]/g, "")
    );

    if (isNaN(numero) || numero <= 0) {
      return null;
    }

    return numero;
  }

  async function adicionarNasFinancas(tipo: "entrada" | "gasto") {
    try {
      const valorNumerico = converterResultadoParaNumero();

      if (!valorNumerico) {
        mostrarToast(
          "Faça um cálculo válido antes de adicionar nas finanças.",
          "error"
        );
        return;
      }

      if (!descricao.trim()) {
        mostrarToast("Preencha uma descrição para a transação.", "error");
        return;
      }

      const dados = await AsyncStorage.getItem("@orby:financas");
      const transacoes: Transacao[] = dados ? JSON.parse(dados) : [];

      const novaTransacao: Transacao = {
        id: Date.now().toString(),
        tipo,
        descricao: descricao.trim(),
        categoria: categoria.trim() || "Calculadora",
        valor: valorNumerico,
        data: new Date().toISOString(),
      };

      const novaLista = [novaTransacao, ...transacoes];

      await AsyncStorage.setItem("@orby:financas", JSON.stringify(novaLista));

      setDescricao("");
      setCategoria("");

      mostrarToast(
        tipo === "gasto"
          ? "Valor adicionado como gasto!"
          : "Valor adicionado como entrada!",
        tipo === "gasto" ? "expense" : "success"
      );
    } catch (error) {
      console.log("Erro ao adicionar nas finanças:", error);
      mostrarToast("Erro ao enviar valor para finanças.", "error");
    }
  }

  function tipoBotao(valor: string) {
    if (valor === "C") return styles.buttonDanger;
    if (valor === "=") return styles.buttonEqual;
    if (["÷", "×", "-", "+", "%", "⌫"].includes(valor)) {
      return styles.buttonOperator;
    }

    return styles.buttonNumber;
  }

  function textoBotao(valor: string) {
    if (valor === "C") return styles.buttonTextDanger;
    if (valor === "=") return styles.buttonTextEqual;
    if (["÷", "×", "-", "+", "%", "⌫"].includes(valor)) {
      return styles.buttonTextOperator;
    }

    return styles.buttonText;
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

        <Text style={styles.title}>Calculadora</Text>

        <Text style={styles.subtitle}>
          Faça contas rápidas e envie o resultado direto para suas finanças.
        </Text>

        <View style={styles.displayCard}>
          <Text style={styles.expressionText}>
            {expressao || "Digite uma conta"}
          </Text>

          <Text style={styles.resultLabel}>Resultado</Text>
          <Text style={styles.resultText}>{resultado}</Text>
        </View>

        <View style={styles.keyboard}>
          {botoes.map((botao) => (
            <TouchableOpacity
              key={botao}
              style={[styles.calcButton, tipoBotao(botao)]}
              onPress={() => adicionarValor(botao)}
              activeOpacity={0.75}
            >
              <Text style={[styles.calcButtonText, textoBotao(botao)]}>
                {botao}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Enviar para finanças</Text>

        <View style={styles.financeCard}>
          <Text style={styles.financeText}>
            Preencha a descrição e a categoria antes de salvar o resultado.
          </Text>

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

          <View style={styles.financeButtons}>
            <TouchableOpacity
              style={[styles.financeButton, styles.expenseButton]}
              onPress={() => adicionarNasFinancas("gasto")}
            >
              <Text style={styles.financeButtonText}>Adicionar como gasto</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.financeButton, styles.incomeButton]}
              onPress={() => adicionarNasFinancas("entrada")}
            >
              <Text style={styles.financeButtonText}>
                Adicionar como entrada
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.viewFinanceButton}
              onPress={() => router.push("/financas")}
            >
              <Text style={styles.viewFinanceButtonText}>Ver finanças</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.historyHeader}>
          <Text style={styles.sectionTitle}>Histórico</Text>

          {historico.length > 0 && (
            <TouchableOpacity
              style={styles.clearHistoryButton}
              onPress={limparHistorico}
            >
              <Text style={styles.clearHistoryText}>Limpar</Text>
            </TouchableOpacity>
          )}
        </View>

        {historico.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Nenhum cálculo feito ainda.</Text>
          </View>
        ) : (
          <View style={styles.historyCard}>
            {historico.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.historyItem}
                onPress={() => {
                  setExpressao(item.expressao);
                  setResultado(item.resultado);
                }}
              >
                <Text style={styles.historyExpression}>{item.expressao}</Text>
                <Text style={styles.historyResult}>{item.resultado}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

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
    paddingBottom: 80,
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

  displayCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 22,
    padding: 20,
    marginBottom: 24,
  },

  expressionText: {
    color: "#CBD5E1",
    fontSize: 20,
    minHeight: 32,
    marginBottom: 18,
  },

  resultLabel: {
    color: "#94A3B8",
    fontSize: 13,
  },

  resultText: {
    color: "#38BDF8",
    fontSize: 38,
    fontWeight: "bold",
    marginTop: 6,
  },

  keyboard: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 28,
  },

  calcButton: {
    width: "22.5%",
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },

  buttonNumber: {
    backgroundColor: "#1E293B",
    borderColor: "#334155",
  },

  buttonOperator: {
    backgroundColor: "#0F172A",
    borderColor: "#38BDF8",
  },

  buttonEqual: {
    backgroundColor: "#38BDF8",
    borderColor: "#38BDF8",
  },

  buttonDanger: {
    backgroundColor: "#7F1D1D",
    borderColor: "#EF4444",
  },

  calcButtonText: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    textAlignVertical: "center",
    includeFontPadding: false,
  },

  buttonText: {
    color: "#FFFFFF",
  },

  buttonTextOperator: {
    color: "#38BDF8",
  },

  buttonTextEqual: {
    color: "#0F172A",
  },

  buttonTextDanger: {
    color: "#FECACA",
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 14,
  },

  financeCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 18,
    marginBottom: 28,
  },

  financeText: {
    color: "#94A3B8",
    lineHeight: 20,
    marginBottom: 14,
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

  financeButtons: {
    gap: 10,
  },

  financeButton: {
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },

  expenseButton: {
    backgroundColor: "#EF4444",
  },

  incomeButton: {
    backgroundColor: "#22C55E",
  },

  financeButtonText: {
    color: "#020617",
    fontWeight: "bold",
    fontSize: 15,
  },

  viewFinanceButton: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },

  viewFinanceButtonText: {
    color: "#38BDF8",
    fontWeight: "bold",
    fontSize: 15,
  },

  emptyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
  },

  emptyText: {
    color: "#94A3B8",
  },

  historyCard: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 18,
    padding: 14,
    marginBottom: 20,
  },

  historyItem: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },

  historyExpression: {
    color: "#CBD5E1",
    fontSize: 14,
  },

  historyResult: {
    color: "#38BDF8",
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 4,
  },

  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  clearHistoryButton: {
    backgroundColor: "#334155",
    borderWidth: 1,
    borderColor: "#475569",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
  },

  clearHistoryText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "bold",
  },

  bottomSpace: {
    height: 80,
  },
});