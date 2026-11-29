import { useQuery } from "@apollo/client";
import { GET_DATUM } from "../API/queries";
import { Position, TemplateData } from "../API/types";

export function useTemplate(
  statCriteria: string,
  sortOrder: string,
  availableForLeagueId?: number | null,
  position?: Position | null,
) {
  const q = useQuery<TemplateData>(GET_DATUM, {
    fetchPolicy: "no-cache",
    variables: {
      orderByTemplate: {
        fieldTemplate: statCriteria,
        orderTemplate: sortOrder,
      },
      availableForLeagueId: availableForLeagueId || null,
      position: position || null,
    },
    notifyOnNetworkStatusChange: true,
    errorPolicy: "all",
    onError(err) {
      console.warn("useTemplate error:", err.message);
    },
  });

  return { ...q };
}
