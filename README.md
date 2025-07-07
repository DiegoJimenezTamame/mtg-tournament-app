
# ⚔️ MTG Tournament App

**MTG Tournament App** is a web application built with **React.js**, **JavaScript**, and **Firebase**. It helps players and organizers of **Magic: The Gathering** events run tournaments efficiently with features like Swiss-style pairings, match result tracking, live standings, and persistent data storage.

> 🚧 The app is still in active development. Some features are experimental and subject to change.

---

## ✨ Features

- 🧑‍🤝‍🧑 **Player Registration** – Add players with names and deck info
- 🏁 **Tournament Setup** – Define tournament name and number of rounds
- 🔁 **Swiss Pairings** – Automatic pairings based on standings
- 🎯 **Result Entry** – Input win/loss/draw match results
- 📊 **Live Standings** – Automatically updated leaderboard after every round
- 🔄 **Round Management** – Start and close rounds, auto-progress rounds
- ☁️ **Firebase Integration** – Syncs tournament data to the cloud for persistence across sessions and devices

---

## 🛠 Tech Stack

- **Frontend**: React.js (JavaScript)
- **State Management**: React Hooks + Context API
- **Routing**: React Router
- **Styling**: CSS Modules or Styled Components
- **Backend**: [Firebase](https://firebase.google.com/)
  - **Firestore** for real-time database
  - **Authentication** *(planned)*
  - **Hosting** *(optional)*
- **Build Tool**: Vite / Create React App

---

## 📦 Installation & Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/DiegoJimenezTamame/mtg-tournament-app.git
   cd mtg-tournament-app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Firebase:
   - Create a Firebase project at [firebase.google.com](https://firebase.google.com)
   - Enable **Firestore**
   - Add your Firebase config to the project (e.g., `src/firebaseConfig.js`)
   ```js
   // Example:
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "your-app.firebaseapp.com",
     projectId: "your-app",
     storageBucket: "your-app.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef"
   };
   ```

4. Start the development server:
   ```bash
   npm start
   ```

---

## 🔧 Usage Guide

1. **Create a Tournament** – Name your tournament and set number of rounds.
2. **Register Players** – Manually add participants through the UI.
3. **Generate Pairings** – Start each round to generate automatic Swiss-style matchups.
4. **Enter Results** – Input match outcomes (win/loss/draw).
5. **Monitor Standings** – View live leaderboard, automatically updated.
6. **Data Sync** – All changes saved to Firebase in real-time.

---

## 🧪 Development Status

| Feature                  | Status             |
|--------------------------|--------------------|
| Firebase Firestore Sync  | ✅ Implemented     |
| Player Registration      | ✅ Complete        |
| Swiss Pairing Logic      | ⚙️ Basic Functional|
| Match Result Entry       | ✅ Done            |
| Live Standings           | ✅ Functional      |
| Round Management         | ✅ Basic Workflow  |
| Auth/User Profiles       | 🔜 Planned         |
| Export/Import Tournaments| 🔜 Planned         |

---

## 🧩 How It Works

- **Swiss Algorithm**: Pairs players with similar records and prevents rematches.
- **Firestore Database**: Stores tournaments, players, and match results in collections.
- **UI Flow**: Step-by-step flow for tournament creation → registration → rounds → results.

---

## 💡 Planned Features

- [ ] Authentication (player & admin modes)
- [ ] Export/import tournament data (JSON/CSV)
- [ ] Opponent Match Win % tiebreakers
- [ ] Dark mode support
- [ ] Mobile responsive UI
- [ ] Round timer & TO dashboard

---

## 🤝 Contributing

We welcome contributions!

1. Fork the repository  
2. Create a feature branch:
   ```bash
   git checkout -b feature/your-feature
   ```
3. Make your changes & commit:
   ```bash
   git commit -m "feat: add new feature"
   ```
4. Push and open a Pull Request

Feel free to open issues for suggestions, bugs, or feature discussions.

---

## 🛡 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

## 👤 Author

**Diego Jimenez Tamame**  

📂 [GitHub](https://github.com/DiegoJimenezTamame)

---

## 🙏 Acknowledgements

- Magic: The Gathering tournament rules & communities  
- Firebase for real-time data sync  
- Swiss pairing logic inspiration from TCG event software
