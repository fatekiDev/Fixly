import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { fontFamily } from "@/constants/theme";
import { AuthField } from "@/components/AuthField";

type PasswordFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  autoComplete?: "current-password" | "new-password";
  onSubmitEditing?: () => void;
};

export function PasswordField({
  label,
  placeholder,
  value,
  onChangeText,
  autoComplete = "current-password",
  onSubmitEditing,
}: PasswordFieldProps) {
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);

  return (
    <AuthField
      autoCapitalize="none"
      autoComplete={autoComplete}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmitEditing}
      placeholder={placeholder}
      returnKeyType="done"
      secureTextEntry={!visible}
      textContentType="password"
      value={value}
      label={label}
      trailing={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          hitSlop={8}
          onPress={() => setVisible((current) => !current)}
          style={styles.revealButton}
        >
          <Text style={styles.action}>{visible ? "Ocultar" : "Mostrar"}</Text>
        </Pressable>
      }
    />
  );
}

function createStyles(colors: ThemeColors) {
  return {
    revealButton: {
    minHeight: 48,
    justifyContent: "center" as const,
    },
    action: {
      color: colors.primaryDark,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
  };
}
