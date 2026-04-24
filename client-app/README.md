# Expense Splitting Application — React Native Client

Expo (React Native) app using React Navigation. Targets iOS/Android simulators and devices.

## Tech
- Expo SDK 51, React Native 0.74
- `@react-navigation/native`, bottom tabs + native stack
- `@expo/vector-icons` (Ionicons)
- `react-native-safe-area-context`
- Async token storage via `@react-native-async-storage/async-storage` (through `AuthContext`)

## Run
```bash
cd client-app
npm install
npm run start
```
Then press `i` / `a` for simulator, or scan QR for Expo Go.

## Configure API URL
Default is set in `src/constants/config.js` (often `http://localhost:8080/api`).

For a **physical device**, use your computer’s LAN IP:
```bash
export EXPO_PUBLIC_API_URL=http://192.168.x.x:8080/api
npm run start
```

## App structure
- `App.js` — `NavigationContainer`, `ToastProvider`, `ToastBanner`, `AuthProvider`, `SafeAreaProvider`
- `src/context/ToastContext.js` — `showToast(message, type?, durationMs?)` for success/error banners (auto-dismiss ~3s, tap to dismiss)
- `src/navigation/AppNavigator.js` — auth stack vs main tabs + nested stacks
- `src/screens/` — feature screens
- `src/components/` — shared UI (`AppHeader`, `PrimaryButton`, `SectionCard`, …)
- `src/theme/theme.js` — colors, spacing, typography
- `src/services/api.js` — REST client (JWT header, JSON + empty-body handling)
- `src/context/AuthContext.js` — login/register/me

## Navigation model
**Tabs:** Home · Friends · Groups · Activity · Profile  

**Friends stack:** main list, friend detail, **Add friend**, **Add expense** (friend flow: `p2p`, `p2pPeerUserId`, `fromFriendFlow`, pair `groupId`)

**Groups stack:** list, **New group**, **Group details**, **Add expense who**, **Add expense** (`groupId`, `groupName`, `prefillParticipants`, optional `p2p` + `p2pPeerUserId` when choosing a friend)

**Profile stack:** account, **Balances**, **Settlements**

## Peer-to-peer expenses
- Open a friend → **Log expense** stays on the Friends stack and opens **Add expense** with a pair group from `POST /groups/pair`.
- **Split options** and **Paid by** only list you and that friend (`p2pPeerUserId`), not other group members.
- Saving shows a success toast for a few seconds, then returns to the friend (or resets to Groups/Home from the group flow).

## API client errors
`src/services/api.js` maps network failures, HTTP status (401/403/5xx), and Spring `ApiError` `message` / `details` into readable `Error` messages.

## Troubleshooting
- **Network request failed:** wrong API URL (use LAN IP on device), or backend not running / firewall.
- **401 on API:** log in again; token may be expired.
- **Metro file limit:** `ulimit -n 65536` before `npm run start`.
