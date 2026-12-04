import React, { useEffect, useState } from "react";
import * as api from "./Services/apiService";
import { BrowserRouter, Route, Routes, Link } from "react-router-dom";

import "./App.css";
import { TransfersHistoryTable } from "./Components/TransfersHistoryTable";
import { AccountList } from "./Components/AccountList";
import { AccountEdit } from "./Components/AccountEdit";
import { Home } from "./Components/Home";
import { TransferEdit } from "./Components/TransferEdit";
import { TopBar } from "./Components/TopBar";
import Login from "./Session/Login";
import { AuthProvider } from "./Session/AuthContext";
import SessionBar from "./Session/SessionBar";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <SessionBar />
          <TopBar />
          <Routes>
            <Route path="/Login" element={<Login />} />
            <Route path="/AccountList" element={<AccountList />} />
            <Route path="/" element={<Home />} />
            <Route path="/Home" element={<Home />} />
            <Route path="/AccountEdit" element={<AccountEdit />} />
            <Route path="/TransferEdit" element={<TransferEdit />} />
            <Route path="/TransfersHistoryTable" element={<TransfersHistoryTable />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
