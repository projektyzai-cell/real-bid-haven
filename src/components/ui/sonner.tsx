import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

// Look and colours live in src/styles.css under `.ss-toaster`.
const Toaster = ({ ...props }: ToasterProps) => {
  const { t } = useTranslation();
  return (
    <Sonner
      className="ss-toaster"
      position="bottom-right"
      closeButton
      theme="light"
      toastOptions={{ closeButtonAriaLabel: t("notify.close") }}
      expand={false}
      duration={6000}
      icons={{
        success: <CheckCircle2 aria-hidden />,
        error: <AlertCircle aria-hidden />,
        warning: <AlertTriangle aria-hidden />,
        info: <Info aria-hidden />,
        loading: <Loader2 aria-hidden className="animate-spin" />,
        close: <X aria-hidden />,
      }}
      {...props}
    />
  );
};

export { Toaster };
