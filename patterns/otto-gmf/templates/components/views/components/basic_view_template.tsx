import { PlayerRowStyles } from "@/src/views/TeamPortal/_styles/PlayerRowStyles";
import React, { memo } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { RowStyles } from "../../../views/_shared/_styles/index";

interface ComponentProps {
  data: any;
  callback: (refData: any) => void;
}

const Component = ({ data, callback }: ComponentProps) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, title, done } = data;

  const statusLabel = () => {
    return done ? "done" : "open";
  };
  return (
    <View testID={"todoRowContainerID"} style={PlayerRowStyles.container}>
      <View style={RowStyles.nameColumn}>
        <Text style={PlayerRowStyles.nameColumnText}>{title}</Text>
      </View>
      <View style={RowStyles.pointsColumn}>
        <Text style={PlayerRowStyles.pointsColumnText}>{statusLabel()}</Text>
      </View>
      <TouchableOpacity onPress={() => callback(data)}>
        <Text>Some Component Text Here</Text>
      </TouchableOpacity>
    </View>
  );
};

export default memo(Component);
