import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(
    () => localStorage.getItem("movieGameLanguage") === "ko"
      ? "ko"
      : "en"
  );

  useEffect(() => {
    localStorage.setItem("movieGameLanguage", language);
    document.documentElement.lang = language;
  }, [language]);

  const t = (english, korean) =>
    language === "ko" ? korean : english;

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  return useContext(LanguageContext);
}