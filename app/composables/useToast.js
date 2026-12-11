// One toast for the whole site, shown by components/AppToast.vue (in the default layout). A new
// toast replaces the one on screen. action: optional { label, run } button, e.g. "Undo".
export function useToast() {
  const toast = useState("toast", () => ({ open: false, text: "", icon: null, action: null, id: 0 }));

  function show(text, { icon = null, action = null } = {}) {
    // A new id restarts the timeout when a toast replaces another one still on screen.
    toast.value = { open: true, text, icon, action, id: toast.value.id + 1 };
  }

  return { toast, show };
}
