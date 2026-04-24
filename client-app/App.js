import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/context/AuthContext";
import { ToastProvider } from "./src/context/ToastContext";
import ToastBanner from "./src/components/ToastBanner";
import AppNavigator from "./src/navigation/AppNavigator";

export default function App() {
  return (
    <ToastProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <NavigationContainer>
            <AppNavigator />
            <ToastBanner />
          </NavigationContainer>
        </AuthProvider>
      </SafeAreaProvider>
    </ToastProvider>
  );
}
