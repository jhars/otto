import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Text,
  View,
} from "react-native";
import ModalTemplate from "../components/ModalTemplate";
//==== GraphQL ========
import { useQuery } from "@apollo/client";
import { GRAPHQL_QUERY } from "../../../API/queries";
import { DataTypeInterface } from "../../../API/types";
//=====================
import TableHeaderTemplate from "@/src/views/TeamPortal/Players/_components/AllPlayersTableHeader";
import { useNavigation } from "@react-navigation/native";
import {
  //   ScreenTemplaScreenTemplateRoutePropte,
  BaseNavigationProps,
} from "../../../navigation/navTypes";

export default function ScreenTemplate() {
  const navigation = useNavigation<BaseNavigationProps>();
  //   const route = useRoute<ScreenTemplateRouteProp>();

  //   const [addPlayer, setAddPlayer] = useState<Player | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  //   const addPlayerFromPlayerRowCallback = useCallback((player: Player) => {
  //     selectPlayerToAdd(player);
  //   }, []);

  //   const cancelModalCallback = useCallback(() => {
  //     setModalVisible(false);
  //   }, []);

  //   const modalCallBack = useCallback(() => {
  //     setModalVisible(false);
  //     navigation.goBack();
  //   }, []);

  //   const failedToAddPlayerCallback = useCallback(() => {
  //     showFailureAlert();
  //   }, []);

  //==== GraphQL ========
  //JH- replace w/ Hook
  const { loading, error, data, refetch } = useQuery<DataTypeInterface>(
    GRAPHQL_QUERY,
    {
      fetchPolicy: "no-cache",
      //   variables: {
      //     orderBy: {
      //       field: statCriteria,
      //       order: sortOrder,
      //     },
      //     availableForLeagueId:
      //       Number(route.params?.availableForLeagueId) || null,
      //     position: route.params?.position || null,
      //   },
    },
  );

  const showFailureAlert = () => {
    setModalVisible(false);
    Alert.alert("ALERT TITLE", "Alert Message", [
      {
        text: "OK",
        onPress: () => navigation.goBack(),
      },
    ]);
  };

  //   const selectPlayerToAdd = (player: Player) => {
  //     setAddPlayer(player);
  //     setModalVisible(true);
  //   };

  if (loading)
    return <ActivityIndicator testID="loading" size="large" color="#0000ff" />;
  if (error) return <Text>Error: {error.message}</Text>;
  //=====================
  //   let renderModal = false;
  let renderModal = true;
  return (
    <View style={{ flex: 1 }}>
      {renderModal && (
        <Modal
          animationType="slide"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(!modalVisible)}
        >
          <ModalTemplate
            testID={"TemplateModalTestID"}
            // playerId={Number(addPlayer.id)}
            // callback={modalCallBack}
            // cancelCallback={cancelModalCallback}
            // failedToAddPlayerCallback={failedToAddPlayerCallback}
          />
        </Modal>
      )}

      <FlatList
        contentContainerStyle={{ paddingBottom: 20 }}
        style={{ height: "100vh" }}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <TableHeaderTemplate callback={sortTableCallback} />
        }
        stickyHeaderIndices={[0]}
        data={data?.players}
        renderItem={({ item }) => <Text>Template Row: {item}</Text>}
      />
    </View>
  );
}
