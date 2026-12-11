/**
 * Formats a match date as day/month and time, following the selected locale
 * (dd/MM HH:mm in Portuguese, MM/dd HH:mm in English), in the visitor's time zone once the page has
 * hydrated and in Brasília time before (server render; see useClientTime).
 */
export const useFormatDate = () => {
  const { locale } = useI18n();
  const { timeZone } = useClientTime();

  const formatDate = (inputDate) => {
    if (!inputDate) return "";
    const date = new Date(inputDate);
    const zone = timeZone.value;
    const datePart = date.toLocaleDateString(locale.value, { day: "2-digit", month: "2-digit", timeZone: zone });
    const timePart = date.toLocaleTimeString(locale.value, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zone });
    return `${datePart} ${timePart}`;
  };

  return { formatDate };
};
