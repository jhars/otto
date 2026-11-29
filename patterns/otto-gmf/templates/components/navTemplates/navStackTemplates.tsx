import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";

// Define the param list for type safety
export type BottomTabParamList = {
  Roster: undefined;
  Matchup: undefined;
  Home: undefined;
  Players: undefined;
  League: undefined;
};

const Tab = createBottomTabNavigator<BottomTabParamList>();

// Placeholder Screen Components
const RosterScreen = () => {
  return (
    <View style={styles.screenContainer}>
      <Text style={styles.screenText}>Roster Screen</Text>
    </View>
  );
};

const MatchupScreen = () => {
  return (
    <View style={styles.screenContainer}>
      <Text style={styles.screenText}>Matchup Screen</Text>
    </View>
  );
};

const HomeScreen = () => {
  return (
    <View style={styles.screenContainer}>
      <Text style={styles.screenText}>Home Screen</Text>
    </View>
  );
};

const PlayersScreen = () => {
  return (
    <View style={styles.screenContainer}>
      <Text style={styles.screenText}>Players Screen</Text>
    </View>
  );
};

const LeagueScreen = () => {
  return (
    <View style={styles.screenContainer}>
      <Text style={styles.screenText}>League Screen</Text>
    </View>
  );
};

// Bottom Tab Navigator Component
export const BottomTabNavigation = () => {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: "blue",
          tabBarInactiveTintColor: "gray",
          tabBarStyle: {
            backgroundColor: "white",
            borderTopWidth: 1,
            borderTopColor: "#e0e0e0",
          },
          headerShown: true,
        }}
      >
        <Tab.Screen
          name="Roster"
          component={RosterScreen}
          options={{
            tabBarLabel: "Roster",
            // tabBarIcon: ({ color, size }) => (
            //   <Icon name="roster-icon" size={size} color={color} />
            // ),
          }}
        />
        <Tab.Screen
          name="Matchup"
          component={MatchupScreen}
          options={{
            tabBarLabel: "Matchup",
            // tabBarIcon: ({ color, size }) => (
            //   <Icon name="matchup-icon" size={size} color={color} />
            // ),
          }}
        />
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarLabel: "Home",
            // tabBarIcon: ({ color, size }) => (
            //   <Icon name="home-icon" size={size} color={color} />
            // ),
          }}
        />
        <Tab.Screen
          name="Players"
          component={PlayersScreen}
          options={{
            tabBarLabel: "Players",
            // tabBarIcon: ({ color, size }) => (
            //   <Icon name="players-icon" size={size} color={color} />
            // ),
          }}
        />
        <Tab.Screen
          name="League"
          component={LeagueScreen}
          options={{
            tabBarLabel: "League",
            // tabBarIcon: ({ color, size }) => (
            //   <Icon name="league-icon" size={size} color={color} />
            // ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  screenText: {
    fontSize: 24,
    fontWeight: "bold",
  },
});
