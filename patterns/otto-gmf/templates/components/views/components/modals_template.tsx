import { InputStyles, ModalStyles } from "@/src/views/_shared/_styles";
import { useMutation } from "@apollo/client";
import React, { memo, useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { GRAPHQL_MUTATION } from "../../../API/mutations";

interface GraphQLMutatioModalProps {
  callback: () => void;
  cancelModalCallback: () => void;
  errorCallback: (error: Error) => void;
  objectId: string;
}

const UpdateRejectedInviteModal = ({
  callback,
  objectId,
  cancelModalCallback,
  errorCallback,
}: GraphQLMutatioModalProps) => {
  const [email, setEmail] = useState<string>("");
  const [err, setErr] = useState<Error | null>(null);

  //JH- replace w/ Hook
  const [mutationResult] = useMutation(GRAPHQL_MUTATION, {
    onCompleted(data) {
      callback();
    },
    errorPolicy: "all",
    onError(e) {
      console.log(setErr(e));
      errorCallback(e);
    },
  });

  if (err) return <Text>Error: {err?.message}</Text>;

  const emailRegex = /^\S+@\S+\.\S+$/;
  const isValidEmail = emailRegex.test(email);

  return (
    <View style={ModalStyles.centeredView}>
      <View style={ModalStyles.modalView}>
        <Text style={ModalStyles.modalText}>
          Enter a new email to send league invitation:
        </Text>

        <TextInput
          style={InputStyles.input}
          onChangeText={setEmail}
          placeholder="New Email"
          value={email}
        />

        <View style={ModalStyles.actionButtons}>
          <TouchableOpacity
            disabled={!isValidEmail}
            style={
              !isValidEmail
                ? ModalStyles.buttonConfirmDisabled
                : ModalStyles.buttonConfirm
            }
            onPress={() => {
              console.log("RUN MUTATION: ");
            //   mutationResult({
            //     variables: {
            //       newEmail: email,
            //       objectId: objectId,
            //     },
              });
            }}
          >
            <Text style={ModalStyles.textStyle}>Confirm</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[ModalStyles.button, ModalStyles.buttonCancel]}
            onPress={() => cancelModalCallback()}
          >
            <Text style={ModalStyles.textStyle}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

// do i need this to be a memo?
export default memo(GraphQLMutatioModal);
