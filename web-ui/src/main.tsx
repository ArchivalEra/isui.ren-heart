import { startComponents } from "@gondel/core";
import { render } from "preact";
import { ensureGondelShellRegistered } from "./gondel/HiddenShellController";
import { Heart } from "./Heart";
import "./styles.css";

ensureGondelShellRegistered();

const root = document.getElementById("app");
if (root) {
  render(<Heart />, root);
  startComponents(root);
}
