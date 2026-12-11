// What a dialog shows, kept on screen while its closing transition runs. The dialog's own value
// (the source) turns null the moment it closes; rendering from `shown` instead lets the content
// shrink away with the dialog instead of blinking out. Call settle on the dialog's @after-leave.
// (components/modals/MatchModalHost.vue does the same for the match modal.)
export function useLingering(source) {
  const shown = shallowRef(toValue(source));
  watch(
    () => toValue(source),
    (value) => {
      if (value != null) shown.value = value;
    }
  );
  const settle = () => (shown.value = toValue(source));
  return { shown, settle };
}
