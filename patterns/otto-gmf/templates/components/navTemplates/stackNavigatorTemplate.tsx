import LiveDraftHomeScreen from "@/src/views_OLD/Draft/screens/LiveDraftHomeScreen";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { CreateLiveDraftParamList } from "../navTypes";

const CreateDraftStack = createNativeStackNavigator<CreateLiveDraftParamList>();
export default function LiveDraftNavigator({ leagueId }: { leagueId: number }) {
  return (
    <CreateDraftStack.Navigator>
      <CreateDraftStack.Screen name="LiveDraftHomeScreen" component={() => <LiveDraftHomeScreen leagueId={leagueId} />} />
    </CreateDraftStack.Navigator>
  );
}
