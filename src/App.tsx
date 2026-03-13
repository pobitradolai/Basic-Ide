// import { useState } from "react";
// import reactLogo from "./assets/react.svg";
// import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import CodeEditor from "./pages/CodeEditor";
import { Provider } from 'react-redux';
import { store } from './store';

function App() {
  return <>
    <Provider store={store}>
      <CodeEditor />
    </Provider>
  </>;
}

export default App;
