import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Modal() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.label}>Painel rápido</Text>
            <Text style={styles.title}>O que deseja fazer?</Text>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => router.back()}
          >
            <Text style={styles.closeText}>×</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.subtitle}>
          Acesse rapidamente as principais funções do Orby.
        </Text>

        <View style={styles.grid}>
          <Link href="/nova-atividade" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>➕</Text>
              <Text style={styles.cardTitle}>Nova atividade</Text>
              <Text style={styles.cardText}>Criar tarefa ou lembrete</Text>
            </TouchableOpacity>
          </Link>

          <Link href="/atividades" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>📚</Text>
              <Text style={styles.cardTitle}>Atividades</Text>
              <Text style={styles.cardText}>Ver tarefas e prazos</Text>
            </TouchableOpacity>
          </Link>

          <Link href="/financas" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>💰</Text>
              <Text style={styles.cardTitle}>Finanças</Text>
              <Text style={styles.cardText}>Entradas e gastos</Text>
            </TouchableOpacity>
          </Link>

          <Link href="/calculadora" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>🧮</Text>
              <Text style={styles.cardTitle}>Calculadora</Text>
              <Text style={styles.cardText}>Calcular e salvar valor</Text>
            </TouchableOpacity>
          </Link>

          <Link href="/habitos" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>🎯</Text>
              <Text style={styles.cardTitle}>Metas e hábitos</Text>
              <Text style={styles.cardText}>Acompanhar evolução</Text>
            </TouchableOpacity>
          </Link>

          <Link href="/perfil" asChild>
            <TouchableOpacity style={styles.card}>
              <Text style={styles.icon}>⚙️</Text>
              <Text style={styles.cardTitle}>Perfil</Text>
              <Text style={styles.cardText}>Configurações do app</Text>
            </TouchableOpacity>
          </Link>
        </View>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.secondaryButtonText}>Fechar painel</Text>
        </TouchableOpacity>
      </View>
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
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },

  label: {
    color: "#38BDF8",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 6,
  },

  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "bold",
  },

  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
  },

  closeText: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 32,
  },

  subtitle: {
    color: "#94A3B8",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  card: {
    width: "47%",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 20,
    padding: 16,
    minHeight: 150,
  },

  icon: {
    fontSize: 30,
    marginBottom: 12,
  },

  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
  },

  cardText: {
    color: "#94A3B8",
    fontSize: 13,
    lineHeight: 18,
  },

  secondaryButton: {
    marginTop: "auto",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },

  secondaryButtonText: {
    color: "#CBD5E1",
    fontSize: 15,
    fontWeight: "bold",
  },
});