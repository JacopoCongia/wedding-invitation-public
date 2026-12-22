import { render } from "@testing-library/react";
import { LanguageProvider } from "../contexts/LanguageProvider";
import { MenuProvider } from "../contexts/MenuProvider";

// Render a component inside the same providers used in main.tsx
export const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <MenuProvider>
      <LanguageProvider>{ui}</LanguageProvider>
    </MenuProvider>,
  );
