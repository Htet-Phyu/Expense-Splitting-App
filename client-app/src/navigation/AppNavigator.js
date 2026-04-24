import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { colors } from "../theme/theme";
import DashboardScreen from "../screens/DashboardScreen";
import FriendsScreen from "../screens/FriendsScreen";
import FriendDetailScreen from "../screens/FriendDetailScreen";
import AddFriendScreen from "../screens/AddFriendScreen";
import AddExpenseScreen from "../screens/AddExpenseScreen";
import GroupsScreen from "../screens/GroupsScreen";
import AddGroupScreen from "../screens/AddGroupScreen";
import GroupDetailsScreen from "../screens/GroupDetailsScreen";
import AddExpenseWhoScreen from "../screens/AddExpenseWhoScreen";
import ActivityHistoryScreen from "../screens/ActivityHistoryScreen";
import ActivityDetailScreen from "../screens/ActivityDetailScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import SplashScreen from "../screens/SplashScreen";
import ProfileScreen from "../screens/ProfileScreen";

const Tab = createBottomTabNavigator();
const HomeStackNav = createNativeStackNavigator();
const FriendsStackNav = createNativeStackNavigator();
const GroupsStackNav = createNativeStackNavigator();
const ProfileStackNav = createNativeStackNavigator();
const ActivityStackNav = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();

function HomeStack() {
  return (
    <HomeStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600", fontSize: 17 },
        headerShadowVisible: false,
        headerBackTitleVisible: false,
      }}
    >
      <HomeStackNav.Screen
        name="HomeMain"
        component={DashboardScreen}
        options={{ title: "Home", headerShadowVisible: false }}
      />
      <HomeStackNav.Screen name="AddExpenseWho" component={AddExpenseWhoScreen} options={{ title: "Add expense" }} />
      <HomeStackNav.Screen name="AddExpense" component={AddExpenseScreen} options={{ headerShown: false }} />
      <HomeStackNav.Screen name="ExpenseDetail" component={ActivityDetailScreen} options={{ title: "Expense" }} />
    </HomeStackNav.Navigator>
  );
}

function FriendsStack() {
  return (
    <FriendsStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600" },
        headerShadowVisible: false,
        headerBackTitleVisible: false,
      }}
    >
      <FriendsStackNav.Screen name="FriendsMain" component={FriendsScreen} options={{ title: "Contacts", headerShadowVisible: false }} />
      <FriendsStackNav.Screen name="FriendDetail" component={FriendDetailScreen} />
      <FriendsStackNav.Screen name="ExpenseDetail" component={ActivityDetailScreen} options={{ title: "Expense" }} />
      <FriendsStackNav.Screen name="AddFriend" component={AddFriendScreen} options={{ title: "Add contact" }} />
      <FriendsStackNav.Screen name="AddExpenseWho" component={AddExpenseWhoScreen} options={{ title: "Add expense" }} />
      <FriendsStackNav.Screen name="AddExpense" component={AddExpenseScreen} options={{ headerShown: false }} />
    </FriendsStackNav.Navigator>
  );
}

function GroupsStack() {
  return (
    <GroupsStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600" },
        headerShadowVisible: false,
        headerBackTitleVisible: false,
      }}
    >
      <GroupsStackNav.Screen name="GroupsHome" component={GroupsScreen} options={{ title: "Groups", headerShadowVisible: false }} />
      <GroupsStackNav.Screen name="AddGroup" component={AddGroupScreen} options={{ title: "New group" }} />
      <GroupsStackNav.Screen
        name="GroupDetails"
        component={GroupDetailsScreen}
        options={({ route }) => ({
          title: route.params?.group?.name || route.params?.group?.displayName || "Group",
          headerLargeTitle: false,
        })}
      />
      <GroupsStackNav.Screen name="AddExpenseWho" component={AddExpenseWhoScreen} options={{ title: "Add expense" }} />
      <GroupsStackNav.Screen name="AddExpense" component={AddExpenseScreen} options={{ headerShown: false }} />
      <GroupsStackNav.Screen name="ExpenseDetail" component={ActivityDetailScreen} options={{ title: "Expense" }} />
    </GroupsStackNav.Navigator>
  );
}

function ProfileStack() {
  return (
    <ProfileStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600" },
        headerShadowVisible: false,
      }}
    >
      <ProfileStackNav.Screen name="ProfileMain" component={ProfileScreen} options={{ title: "Account", headerShadowVisible: false }} />
    </ProfileStackNav.Navigator>
  );
}

function ActivityStack() {
  return (
    <ActivityStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600" },
        headerShadowVisible: false,
      }}
    >
      <ActivityStackNav.Screen name="ActivityList" component={ActivityHistoryScreen} options={{ title: "Activity", headerShadowVisible: false }} />
      <ActivityStackNav.Screen name="ExpenseDetail" component={ActivityDetailScreen} options={{ title: "Expense" }} />
    </ActivityStackNav.Navigator>
  );
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
}

function tabIcon(routeName, focused, size) {
  const map = {
    Home: focused ? "home" : "home-outline",
    Friends: focused ? "people" : "people-outline",
    Groups: focused ? "people-circle" : "people-circle-outline",
    Activity: focused ? "reader" : "reader-outline",
    Profile: focused ? "person-circle" : "person-circle-outline",
  };
  const name = map[routeName] || "ellipse-outline";
  return <Ionicons name={name} size={size} color={focused ? colors.primary : colors.textMuted} />;
}

function tabBarOnRoot(route, rootScreenName, tabPadBottom) {
  const focused = getFocusedRouteNameFromRoute(route) ?? rootScreenName;
  const show = focused === rootScreenName;
  return show
    ? {
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
        paddingTop: 6,
        paddingBottom: tabPadBottom,
        height: 52 + tabPadBottom,
      }
    : { display: "none" };
}

export default function AppNavigator() {
  const { loading, isAuthenticated } = useAuth();
  const insets = useSafeAreaInsets();
  const tabPadBottom = Math.max(insets.bottom, 6);
  if (loading) return <SplashScreen />;
  if (!isAuthenticated) return <AuthNavigator />;
  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginBottom: 2 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 6,
          paddingBottom: tabPadBottom,
          height: 52 + tabPadBottom,
        },
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ focused, size }) => tabIcon(route.name, focused, size),
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={({ route }) => ({
          title: "Home",
          tabBarStyle: tabBarOnRoot(route, "HomeMain", tabPadBottom),
        })}
      />
      <Tab.Screen
        name="Friends"
        component={FriendsStack}
        options={({ route }) => ({
          title: "Contacts",
          tabBarStyle: tabBarOnRoot(route, "FriendsMain", tabPadBottom),
        })}
      />
      <Tab.Screen
        name="Groups"
        component={GroupsStack}
        options={({ route }) => ({
          title: "Groups",
          tabBarStyle: tabBarOnRoot(route, "GroupsHome", tabPadBottom),
        })}
      />
      <Tab.Screen
        name="Activity"
        component={ActivityStack}
        options={({ route }) => ({
          title: "Activity",
          tabBarStyle: tabBarOnRoot(route, "ActivityList", tabPadBottom),
        })}
      />
      <Tab.Screen name="Profile" component={ProfileStack} options={{ title: "Profile" }} />
    </Tab.Navigator>
  );
}
