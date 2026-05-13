import { Tabs } from "expo-router";
import { Text, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useSafeAreaInsets } from "react-native-safe-area-context";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

if (Platform.OS === "android") {
  Notifications.setNotificationChannelAsync("default", {
    name: "Lembretes do Orby",
    importance: Notifications.AndroidImportance.MAX,
    sound: "default",
  });
}

export default function Layout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#0F172A",
          borderTopColor: "#334155",
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
        },
        tabBarActiveTintColor: "#38BDF8",
        tabBarInactiveTintColor: "#94A3B8",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Início",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>🏠</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="atividades"
        options={{
          title: "Atividades",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>📌</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="calendario"
        options={{
          title: "Calendário",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>📅</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="financas"
        options={{
          title: "Finanças",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>💰</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="investimentos"
        options={{
          title: "Investir",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>📈</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 22 }}>⚙️</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="habitos"
        options={{
          href: null as any,
        }}
      />

      <Tabs.Screen
        name="calculadora"
        options={{
          href: null as any,
        }}
      />

      <Tabs.Screen
        name="nova-atividade"
        options={{
          href: null as any,
        }}
      />

      <Tabs.Screen
        name="editar-atividade"
        options={{
          href: null as any,
        }}
      />

      <Tabs.Screen
        name="modal"
        options={{
          href: null as any,
        }}
      />
    </Tabs>
  );
}