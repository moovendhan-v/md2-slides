"use client";

import { useEffect } from "react";
import { AppHeader } from "@/components/shell/app-header";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { ShortcutsDialog } from "@/components/shell/shortcuts-dialog";
import { BootScreen } from "@/components/shell/boot-screen";
import { AuthScreen } from "@/features/auth/auth-screen";
import { AiDialog } from "@/features/ai/ai-dialog";
import { BrandDialog } from "@/features/brand/brand-dialog";
import { CommandPalette } from "@/features/palette/command-palette";
import { CommitDialog } from "@/features/commit/commit-dialog";
import { ContributeDialog } from "@/features/community/contribute-dialog";
import { RestoreDialog } from "@/features/drafts/restore-dialog";
import { SignOutDialog } from "@/features/drafts/sign-out-dialog";
import { useDraftSaving } from "@/features/drafts/use-draft-saving";
import { DiagramDialog } from "@/features/editor/diagram-dialog";
import { EditorView } from "@/features/editor/editor-view";
import { NewSlideDialog } from "@/features/editor/new-slide-dialog";
import { PrintRoot } from "@/features/present/print-root";
import { PhoneRemote } from "@/features/remote/phone-remote";
import { EditorPresenter } from "@/features/present/editor-presenter";
import { PlaygroundView } from "@/features/playground/playground-view";
import { useSavedDiagram } from "@/features/playground/use-saved-diagram";
import { ProfileView } from "@/features/profile/profile-view";
import { RepoView } from "@/features/repo/repo-view";
import { RepoPickerDialog } from "@/features/repos/repo-picker-dialog";
import { ShareDialog } from "@/features/share/share-dialog";
import { ExportDialog } from "@/features/export/export-dialog";
import { ImportDialog } from "@/features/import/import-dialog";
import { useSelectedRepos } from "@/hooks/use-selected-repos";
import { StudioView } from "@/features/studio/studio-view";
import { TemplatesView } from "@/features/templates/templates-view";
import { useGlobalKeys } from "@/hooks/use-global-keys";
import { useFileLink } from "@/hooks/use-file-link";
import { useMeQuery, useReposQuery } from "@/hooks/use-queries";
import { isSignedOut } from "@/services/git/github-provider";
import { readFileLink, readNewLink } from "@/domain/file-link";
import { useComments } from "@/stores/comments";
import { usePresent } from "@/stores/present";
import { useUi, type View } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { isQuick, useVoice } from "@/stores/voice";
import { useEarlyVoice } from "@/features/present/voice/use-speech";
import { DeckProvider } from "./deck-context";
import { useRepoHostRegistration } from "./use-repo-host";

/** View registry: adding a screen means adding one entry here. */
const VIEWS: Record<View, () => React.ReactNode> = {
  editor: () => <EditorView />,
  studio: () => <StudioView />,
  templates: () => <TemplatesView />,
  playground: () => <PlaygroundView />,
  repo: () => <RepoView />,
  profile: () => <ProfileView />,
};

const WITH_PHONE = { notes: true, share: true, phone: PhoneRemote, natural: true };

function Shell() {
  useGlobalKeys();
  useRepoHostRegistration();
  useSavedDiagram();
  useFileLink();
  const login = useMeQuery().data?.user?.login ?? "";
  useDraftSaving(login);
  useEffect(() => useComments.setState({ author: login || null }), [login]);
  const view = useUi((s) => s.view);
  const presenting = usePresent((s) => s.active);
  const printing = useUi((s) => s.printing);
  const open = useWorkspace((s) => !!s.activeKey) && view === "editor";
  const voice = useVoice((s) => s.voice);
  useEarlyVoice(open && isQuick(voice));
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-950">
      <AppHeader />
      <div className="relative flex min-h-0 flex-1">
        <AppSidebar />
        <main key={view} className="ui-fade flex min-w-0 flex-1 flex-col">{VIEWS[view]()}</main>
      </div>
      <CommandPalette />
      <CommitDialog />
      <ContributeDialog />
      <AiDialog />
      <NewSlideDialog />
      <DiagramDialog />
      <RepoPickerDialog />
      <ShareDialog />
      <ExportDialog />
      <ImportDialog />
      <BrandDialog />
      <SignOutDialog />
      <RestoreDialog />
      <ShortcutsDialog />
      {presenting && <EditorPresenter mode={WITH_PHONE} />}
      {printing && <PrintRoot />}
    </div>
  );
}

export function Workspace() {
  const repos = useReposQuery(true);
  const selected = useSelectedRepos();
  useEffect(() => {
    if (!repos.data) return;
    const ui = useUi.getState();
    // First visit: ask which repositories to use instead of loading everything. A link to a file chooses its own.
    if (!selected.hasChosen && repos.data.length && !readFileLink(location.search) && !readNewLink(location.search)) ui.openModal("repos");
    else if (!ui.repoView || !selected.ids.includes(ui.repoView)) ui.set({ repoView: selected.ids[0] ?? null });
  }, [repos.data, selected.hasChosen, selected.ids]);
  if (repos.isPending) return <BootScreen label="Loading your GitHub repositories…" />;
  // Only when nothing has loaded yet: a failed refresh must not replace the editor and hide unsaved edits.
  if (repos.isError && !repos.data) {
    if (isSignedOut(repos.error)) return <AuthScreen notice={repos.error.message} />;
    return <BootScreen label={`Could not load repositories: ${repos.error.message}`} onRetry={() => void repos.refetch()} retrying={repos.isFetching} />;
  }
  return (
    <DeckProvider>
      <Shell />
    </DeckProvider>
  );
}
