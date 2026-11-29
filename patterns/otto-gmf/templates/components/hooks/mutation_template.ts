import { useMutation } from "@apollo/client";
import { GRAPHQL_MUTATION } from "../../../API/mutations";
interface Variables {
  id: string;
}

export function useObjectReference() {
  const vars = {
    id: "XXX-000-XXX-000",
  };
  const q = useMutation(GRAPHQL_MUTATION, {
    variables: { vars },
    notifyOnNetworkStatusChange: true,
    // fetchPolicy: "no-cache",
    // pollInterval: 30000,
    errorPolicy: "all",
    onError(err) {
      console.warn(err.message);
    },
  });

  return { ...q };
}
