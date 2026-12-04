import { GondelBaseComponent, registerComponent } from "@gondel/core";

export const SHELL_CHAR_EVENT = "heart:shell-char";
export const SHELL_BACKSPACE_EVENT = "heart:shell-backspace";
export const SHELL_SUBMIT_EVENT = "heart:shell-submit";

/**
 * Gondel island binding the disguised typewriter line to a real stdin buffer.
 */
export class HiddenShellController extends GondelBaseComponent {
  private inputEl: HTMLInputElement | null = null;
  private onWindowKeyDown = (e: KeyboardEvent) => this.handleWindowKeyDown(e);
  private onHostClick = () => this.focusInput();

  public start(): void {
    this.inputEl = this._ctx.querySelector<HTMLInputElement>("[data-shell-input]");
    this._ctx.addEventListener("click", this.onHostClick);
    window.addEventListener("keydown", this.onWindowKeyDown);
  }

  public stop(): void {
    this._ctx.removeEventListener("click", this.onHostClick);
    window.removeEventListener("keydown", this.onWindowKeyDown);
    this.inputEl = null;
  }

  private focusInput(): void {
    this.inputEl?.focus({ preventScroll: true });
  }

  private handleWindowKeyDown(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && target !== this.inputEl && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
      return;
    }
    // If user already focuses our hidden input, let its native input/keydown handle mobile/IME cleanly.
    if (target === this.inputEl) {
      return;
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      this._ctx.dispatchEvent(new CustomEvent(SHELL_BACKSPACE_EVENT, { bubbles: true }));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      this._ctx.dispatchEvent(new CustomEvent(SHELL_SUBMIT_EVENT, { bubbles: true }));
      return;
    }
    if (/^[0-9a-zA-Z?]$/.test(e.key)) {
      // Keep single-letter stage hotkeys ('p') working when buffer is empty
      if ((e.key === "p" || e.key === "P") && !this._ctx.hasAttribute("data-shell-typing")) {
        return;
      }
      e.preventDefault();
      this._ctx.dispatchEvent(
        new CustomEvent(SHELL_CHAR_EVENT, { bubbles: true, detail: { char: e.key } }),
      );
    }
  }
}

let registered = false;

export function ensureGondelShellRegistered(): void {
  if (registered) return;
  registered = true;
  registerComponent("HiddenShell", HiddenShellController);
}
