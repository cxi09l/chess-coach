import { createRoot } from "react-dom/client";
import "../styles.css";
import "./ideas.css";
import IdeasPage from "./IdeasPage";

const root = document.getElementById("root");
if (root === null) throw new Error("The page has no root element.");
createRoot(root).render(<IdeasPage />);
