import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { ListItem } from "../../components/ui/ListItem";
import { Badge } from "../../components/ui/Badge";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import {
  secretariatAssignTeacherUe,
  secretariatEnrollStudentUe,
  secretariatSearchAssignableUsers,
  secretariatSearchUes
} from "../../services/secretariatService";
import type { SecretariatAssignableUser, UEOut } from "../../types/secretariat";
import { getApiErrorMessage } from "../../utils/apiError";

type TargetRole = "ETUDIANT" | "PROFESSEUR";

export default function SecretariatAssignmentsScreen() {
  const [targetRole, setTargetRole] = useState<TargetRole | null>("ETUDIANT");
  const [userSearch, setUserSearch] = useState("");
  const [ueSearch, setUeSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<SecretariatAssignableUser | null>(null);
  const [selectedUe, setSelectedUe] = useState<UEOut | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const usersQuery = useApiQuery(
    () => (targetRole ? secretariatSearchAssignableUsers(targetRole, userSearch, 12) : Promise.resolve([] as SecretariatAssignableUser[])),
    [targetRole, userSearch]
  );
  const uesQuery = useApiQuery(
    () => secretariatSearchUes(ueSearch, 12),
    [ueSearch]
  );

  useEffect(() => {
    setSelectedUser(null);
    setError(null);
    setSuccess(null);
  }, [targetRole]);

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);
  const ues = useMemo(() => uesQuery.data ?? [], [uesQuery.data]);

  const handleAssign = async () => {
    if (!targetRole) {
      setError("Sélectionnez d'abord Étudiants ou Professeurs.");
      setSuccess(null);
      return;
    }

    if (!selectedUser || !selectedUe) {
      setError("Sélectionnez d'abord une personne et une UE.");
      setSuccess(null);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setSuccess(null);

      if (targetRole === "ETUDIANT") {
        await secretariatEnrollStudentUe(selectedUser.matricule, selectedUe.code);
      } else {
        await secretariatAssignTeacherUe(selectedUser.matricule, selectedUe.code);
      }

      setSuccess(`Affectation enregistrée : ${selectedUser.prenom} ${selectedUser.nom} -> ${selectedUe.code}`);
      setSelectedUser(null);
      setSelectedUe(null);
      void usersQuery.reload();
      void uesQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'enregistrer l'affectation."));
      setSuccess(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Section
        title="Affectations"
        description="Associez un étudiant ou un professeur à une UE via recherche."
      >
        <View style={styles.roleRow}>
          <RoleChip
            label="Étudiants"
            active={targetRole === "ETUDIANT"}
            onPress={() => setTargetRole((prev) => (prev === "ETUDIANT" ? null : "ETUDIANT"))}
          />
          <RoleChip
            label="Professeurs"
            active={targetRole === "PROFESSEUR"}
            onPress={() => setTargetRole((prev) => (prev === "PROFESSEUR" ? null : "PROFESSEUR"))}
          />
        </View>
      </Section>

      <Section
        title={
          targetRole === "ETUDIANT"
            ? "Recherche étudiant"
            : targetRole === "PROFESSEUR"
              ? "Recherche professeur"
              : "Recherche personne"
        }
        description="Recherchez par matricule, nom ou prénom."
      >
        <TextField
          label={targetRole === "ETUDIANT" ? "Étudiant" : targetRole === "PROFESSEUR" ? "Professeur" : "Personne"}
          value={userSearch}
          onChangeText={setUserSearch}
          placeholder={
            targetRole === "ETUDIANT"
              ? "Ex: STUD180302 ou Dupont"
              : targetRole === "PROFESSEUR"
                ? "Ex: PROF180302 ou Martin"
                : "Choisissez d'abord Étudiants ou Professeurs"
          }
          editable={Boolean(targetRole)}
        />
        {!targetRole ? <Text style={styles.info}>Sélectionnez un type de personne pour lancer la recherche.</Text> : null}
        {usersQuery.loading ? <Text style={styles.info}>Recherche en cours...</Text> : null}
        {usersQuery.error ? <InlineMessage variant="error" message="Erreur lors de la recherche d'utilisateurs." /> : null}
        <View style={styles.list}>
          {users.map((user) => {
            const isSelected = selectedUser?.matricule === user.matricule;
            return (
              <ListItem
                key={user.matricule}
                title={`${user.prenom} ${user.nom}`}
                subtitle={user.matricule}
                meta={user.email}
                right={isSelected ? <Badge label="Sélectionné" variant="success" /> : undefined}
                onPress={() => {
                  setSelectedUser((prev) => (prev?.matricule === user.matricule ? null : user));
                  setError(null);
                }}
                style={isSelected ? styles.selectedItem : undefined}
              />
            );
          })}
        </View>
      </Section>

      <Section
        title="Recherche UE"
        description="Recherchez une matière par code ou intitulé."
      >
        <TextField
          label="UE"
          value={ueSearch}
          onChangeText={setUeSearch}
          placeholder="Ex: INFOB318 ou Algorithmique"
        />
        {uesQuery.loading ? <Text style={styles.info}>Recherche en cours...</Text> : null}
        {uesQuery.error ? <InlineMessage variant="error" message="Erreur lors de la recherche des UE." /> : null}
        <View style={styles.list}>
          {ues.map((ue) => {
            const isSelected = selectedUe?.code === ue.code;
            return (
              <ListItem
                key={ue.code}
                title={ue.code}
                subtitle={ue.nom}
                meta={ue.bloc ? `Bloc ${ue.bloc}` : undefined}
                right={isSelected ? <Badge label="Sélectionnée" variant="success" /> : undefined}
                onPress={() => {
                  setSelectedUe((prev) => (prev?.code === ue.code ? null : ue));
                  setError(null);
                }}
                style={isSelected ? styles.selectedItem : undefined}
              />
            );
          })}
        </View>
      </Section>

      <Section title="Validation" description="Confirmez l'affectation sélectionnée.">
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {selectedUser
              ? `${selectedUser.prenom} ${selectedUser.nom} (${selectedUser.matricule})`
              : "Aucune personne sélectionnée"}
          </Text>
          <Text style={styles.summaryText}>
            {selectedUe
              ? `${selectedUe.code} - ${selectedUe.nom}`
              : "Aucune UE sélectionnée"}
          </Text>
        </View>

        {error ? <InlineMessage variant="error" message={error} /> : null}
        {success ? <InlineMessage variant="success" message={success} /> : null}

        <Button
          label={submitting ? "Enregistrement..." : "Affecter"}
          onPress={() => {
            void handleAssign();
          }}
          loading={submitting}
          full
        />
      </Section>
    </Screen>
  );
}

function RoleChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? styles.chipActive : null]}>
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  roleRow: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: theme.colors.surface
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)"
  },
  chipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text
  },
  chipTextActive: {
    color: theme.colors.primary
  },
  info: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  },
  list: {
    gap: theme.spacing.sm
  },
  selectedItem: {
    borderColor: "#2dd4bf",
    backgroundColor: "#f0fdfa"
  },
  summary: {
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceSoft,
    padding: theme.spacing.sm
  },
  summaryText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.text
  }
});
