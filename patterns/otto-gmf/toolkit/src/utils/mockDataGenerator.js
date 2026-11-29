/**
 * Generate mock data for React Native components
 */

/**
 * Generate mock data based on component type and props
 * @param {string} componentName - Component name
 * @param {number} count - Number of items to generate
 * @returns {Array} Array of mock data items
 */
export function generateMockData(componentName, count = 3) {
  const generators = {
    'TeamRow': () => ({
      id: generateId(),
      name: randomTeamName(),
      wins: randomInt(0, 10),
      losses: randomInt(0, 10),
      points: randomInt(50, 200),
    }),
    
    'PlayerRow': () => ({
      id: generateId(),
      firstName: randomFirstName(),
      lastName: randomLastName(),
      position: randomPosition(),
      statistics: {
        statLineLastSeason: {
          points: randomInt(10, 80),
          goals: randomInt(5, 40),
          assists: randomInt(5, 40),
        }
      },
    }),
    
    'LeagueRow': () => ({
      id: generateId(),
      title: randomLeagueName(),
      public: Math.random() > 0.5,
      teamCount: randomInt(4, 12),
    }),
    
    'MessageRow': () => ({
      id: generateId(),
      subject: randomSubject(),
      message: randomMessage(),
      from: randomName(),
      date: new Date().toISOString(),
    }),
    
    'RosterRow': () => ({
      id: generateId(),
      position: randomPosition(),
      player: {
        firstName: randomFirstName(),
        lastName: randomLastName(),
        statistics: {
          points: randomInt(10, 80),
        }
      },
    }),
  };

  const generator = generators[componentName] || generators['TeamRow'];
  return Array.from({ length: count }, () => generator());
}

/**
 * Detect if component is a list component
 * @param {Object} jsx - JSX structure
 * @returns {Object|null} List info if found
 */
export function detectListComponent(jsx) {
  if (!jsx || !jsx.children) return null;

  // Check for FlatList
  const flatList = findElementByName(jsx, 'FlatList');
  if (flatList && flatList.props && flatList.props.renderItem) {
    // Extract component name from renderItem
    const renderItem = flatList.props.renderItem;
    if (typeof renderItem === 'string') {
      const match = renderItem.match(/<(\w+)/);
      if (match) {
        return {
          type: 'FlatList',
          itemComponent: match[1],
          data: flatList.props.data,
        };
      }
    }
    return {
      type: 'FlatList',
      itemComponent: 'Item',
      data: flatList.props.data,
    };
  }

  // Check for map() calls
  // This would require more complex AST analysis
  
  return null;
}

/**
 * Find element by name in JSX tree
 * @param {Object} jsx - JSX structure
 * @param {string} name - Element name to find
 * @returns {Object|null} Element if found
 */
function findElementByName(jsx, name) {
  if (!jsx) return null;
  
  if (jsx.type === 'element' && jsx.name === name) {
    return jsx;
  }
  
  if (jsx.children) {
    for (const child of jsx.children) {
      const found = findElementByName(child, name);
      if (found) return found;
    }
  }
  
  return null;
}

// Mock data helpers
let idCounter = 1000;

function generateId() {
  return `mock-id-${idCounter++}`;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomTeamName() {
  const names = [
    'Lightning Bolts',
    'Thunder Hawks',
    'Storm Chasers',
    'Wild Warriors',
    'Phoenix Rising',
    'Dragon Slayers',
    'Titan Force',
    'Eagle Squad',
  ];
  return names[randomInt(0, names.length - 1)];
}

function randomFirstName() {
  const names = ['John', 'Mike', 'Chris', 'Alex', 'Ryan', 'Jake', 'Matt', 'Tom', 'Dan', 'Sam'];
  return names[randomInt(0, names.length - 1)];
}

function randomLastName() {
  const names = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez'];
  return names[randomInt(0, names.length - 1)];
}

function randomName() {
  return `${randomFirstName()} ${randomLastName()}`;
}

function randomPosition() {
  const positions = ['Attack', 'Midfield', 'Defense', 'Goalie', 'SSDM', 'LSM', 'FO'];
  return positions[randomInt(0, positions.length - 1)];
}

function randomLeagueName() {
  const adjectives = ['Elite', 'Pro', 'Premier', 'Championship', 'All-Star', 'Competitive'];
  const nouns = ['League', 'Division', 'Conference', 'Series', 'Tournament'];
  return `${adjectives[randomInt(0, adjectives.length - 1)]} ${nouns[randomInt(0, nouns.length - 1)]}`;
}

function randomSubject() {
  const subjects = [
    'Draft Time Set',
    'League Invitation',
    'Trade Offer',
    'Roster Update',
    'League Message',
    'Schedule Change',
  ];
  return subjects[randomInt(0, subjects.length - 1)];
}

function randomMessage() {
  const messages = [
    'Your draft has been scheduled for next week.',
    'You have been invited to join a new league.',
    'A trade offer has been sent to your team.',
    'Your roster has been updated.',
    'The commissioner has sent a message to all teams.',
    'The league schedule has been updated.',
  ];
  return messages[randomInt(0, messages.length - 1)];
}

