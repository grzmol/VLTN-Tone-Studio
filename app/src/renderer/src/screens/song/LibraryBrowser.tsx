import { useEffect, useMemo, useState } from "react";
import { ArrowUpDownIcon, EllipsisIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useSongLibrary } from "@/song/library";
import { isRunning, useAnalysisJob } from "@/song/analysis/analysis-job";
import { NO_BROWSE, browseSongs, folderRows, type BrowseState } from "@/song/library-browse";
import { formatTime } from "@/song/stems/mix";
import { runningSeconds } from "@/song/performance/running-time";
import { SORT_KEYS, SORT_LABELS, type SmartRules, type SortKey } from "@shared/library-filter";
import { overridesFor } from "@shared/entry-overrides";
import type { LibraryFolder, LibrarySong } from "@shared/song-library";
import { FilterBuilder } from "./FilterBuilder";
import { SongDetails, parseKeywords } from "./SongDetails";
import { AnalyseSongsDialog } from "./AnalyseSongsDialog";
import type { BatchSong } from "@/song/analysis/batch";

const field = "field";
const EMPTY_FILTER: SmartRules = { match: "all", rules: [], sort: "title" };

/**
 * The saved songs: search, folders, a filter, a sort and an A to Z index for a long list. Each song can be loaded, queued next or added to
 * the queue. Songs can be selected for a batch edit: add to a playlist, set the colour, the keywords or the folder, or delete.
 */
export function LibraryBrowser() {
  const library = useSongLibrary();
  const [view, setView] = useState<BrowseState>(NO_BROWSE);
  const [filtering, setFiltering] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirm, setConfirm] = useState("");
  const [folderName, setFolderName] = useState("");
  const [batch, setBatch] = useState({ playlist: "", colour: "#3b82f6", keywords: "", folder: "" });
  const [message, setMessage] = useState("");
  // The name for a playlist made from the selected songs. Null while the name is not being asked for.
  const [newPlaylist, setNewPlaylist] = useState<string | null>(null);
  // Which songs the analysis dialog works on: the selection, or the whole library. Null while the dialog is closed.
  const [analysing, setAnalysing] = useState<"selected" | "all" | null>(null);
  // The status bar asks for the dialog on a running analysis. The dialog then shows that run, whichever songs it started on.
  const openRequested = useAnalysisJob((s) => s.openRequested);
  const analysisRunning = isRunning(useAnalysisJob((s) => s.phase));
  useEffect(() => {
    if (!openRequested) return;
    useAnalysisJob.getState().consumeOpenRequest();
    setAnalysing("all");
  }, [openRequested]);
  const songs = library.index.songs;
  const folders = library.index.folders;
  const result = useMemo(() => browseSongs(songs, folders, view), [songs, folders, view]);
  const tree = folderRows(folders);
  const chosen = view.folderId ? folders.find((f) => f.id === view.folderId) : undefined;
  const picked = [...selected].filter((id) => songs.some((s) => s.id === id));
  const single = picked.length === 1 ? songs.find((s) => s.id === picked[0]) : undefined;
  const playlists = library.index.playlists.filter((p) => !p.smart);
  const selectedSeconds = (id: string) => {
    const song = songs.find((s) => s.id === id);
    return song ? runningSeconds(song) : 0;
  };
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const jump = (index: number) => document.getElementById(`library-row-${index}`)?.scrollIntoView?.({ block: "start" });
  const addFolder = () => {
    const name = folderName.trim();
    if (!name) return;
    void library.saveFolders([...folders, { id: crypto.randomUUID(), name, ...(chosen ? { parentId: chosen.id } : {}) }]).then(() => setFolderName(""));
  };
  const deleteFolder = (folder: LibraryFolder) => {
    setMessage("");
    void library.saveFolders(folders.filter((f) => f.id !== folder.id));
    setView({ ...view, folderId: null });
  };
  const runBatch = async (change: () => Promise<void>) => {
    setMessage("");
    await change();
  };
  /** Makes a playlist of the selected songs. The Playlists panel opens it once it is saved. */
  const createFromSelected = async () => {
    const name = newPlaylist?.trim();
    if (!name) return;
    setMessage("");
    const saved = await library.addPlaylist({ id: crypto.randomUUID(), name, songs: picked, sets: [], overrides: picked.map(() => null) });
    if (saved) setNewPlaylist(null);
  };
  const deleteSelected = async () => {
    setConfirm("");
    for (const id of picked) await library.remove(id);
    setSelected(new Set());
  };
  return (
    <section aria-label="Saved songs" className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-semibold">Songs</h2>
        <span className="mr-auto text-sm text-silkscreen-3">
          {result.songs.length} shown{view.folderId ? ` in ${chosen?.name ?? "this folder"}` : ""}
        </span>
        <Button variant="ghost" size="sm" disabled={library.busy || !songs.length} onClick={() => setAnalysing("all")}>
          {analysisRunning ? "Analysis running…" : "Analyse all songs…"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label="Search saved songs"
          placeholder="Search title, artist, notes or keywords"
          className={field + " min-w-0 flex-1"}
          value={view.query}
          onChange={(e) => setView({ ...view, query: e.target.value })}
        />
        <select aria-label="Sort songs" className={field} value={view.sort} onChange={(e) => setView({ ...view, sort: e.target.value as SortKey })}>
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              {SORT_LABELS[key]}
            </option>
          ))}
        </select>
        <Button variant="outline" size="icon" aria-label="Reverse order" title="Reverse order" aria-pressed={view.reverse} onClick={() => setView({ ...view, reverse: !view.reverse })}>
          <ArrowUpDownIcon aria-hidden />
        </Button>
        <Button variant="outline" aria-pressed={filtering} onClick={() => setFiltering(!filtering)}>
          {filtering ? "Hide filter" : "Filter the list"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm" aria-label="Folders">
        <Button size="sm" variant={view.folderId ? "ghost" : "secondary"} onClick={() => setView({ ...view, folderId: null })}>
          All songs
        </Button>
        {tree.map(({ folder, depth }) => (
          <Button
            key={folder.id}
            size="sm"
            variant={view.folderId === folder.id ? "secondary" : "ghost"}
            style={{ marginLeft: depth * 12 }}
            onClick={() => setView({ ...view, folderId: folder.id })}
          >
            {folder.name}
          </Button>
        ))}
        <input
          aria-label="New folder name"
          placeholder={chosen ? `New folder in ${chosen.name}` : "New folder"}
          className={cn(field, "ml-auto w-40")}
          value={folderName}
          onChange={(e) => setFolderName(e.target.value)}
        />
        <Button size="sm" variant="ghost" disabled={!folderName.trim() || library.busy} onClick={addFolder}>
          Add folder
        </Button>
        {chosen && (
          <Button size="sm" variant="ghost" disabled={library.busy} onClick={() => deleteFolder(chosen)}>
            Delete folder
          </Button>
        )}
      </div>
      {filtering && (
        <div className="rounded border border-seam p-3">
          <FilterBuilder value={view.filter ?? EMPTY_FILTER} folders={folders} showSort={false} onChange={(filter) => setView({ ...view, filter })} />
          <Button variant="outline" className="mt-2" onClick={() => setView({ ...view, filter: null })}>
            Clear filter
          </Button>
        </div>
      )}
      {result.problems.map((problem) => (
        <p key={problem} role="alert" className="text-sm text-red-400">
          {problem}
        </p>
      ))}
      {result.letters.length > 0 && (
        <nav aria-label="Jump to letter" className="flex flex-wrap gap-1 text-sm">
          {result.letters.map(({ letter, index }) => (
            <button key={letter} type="button" className="rounded px-1 hover:underline" onClick={() => jump(index)}>
              {letter}
            </button>
          ))}
        </nav>
      )}
      {!songs.length && <p>No saved songs. Open audio, prepare it, then save it.</p>}
      {result.songs.length > 0 && (
        <div aria-hidden className={cn(COLUMNS, "border-b border-seam px-2 pb-2 text-xs text-silkscreen-3")}>
          <span />
          <span />
          <span>Title</span>
          <span>Key</span>
          <span className="text-right">BPM</span>
          <span className="text-right">Length</span>
          <span className="w-[176px]" />
        </div>
      )}
      <ul className="space-y-0.5">
        {result.songs.map((song, index) => (
          <SongRow
            key={song.id}
            song={song}
            index={index}
            checked={selected.has(song.id)}
            onToggle={() => toggle(song.id)}
            disabled={library.busy}
            confirming={confirm === song.id}
            onConfirm={(on) => setConfirm(on ? song.id : "")}
            onDelete={() => {
              setConfirm("");
              void library.remove(song.id);
            }}
            onLoad={() => void library.load(song.id)}
            onNext={() => setMessage(library.playNextSong(song.id) ?? `${song.title} plays next.`)}
            onQueue={() => setMessage(library.addToQueue([song.id]) ?? `${song.title} added to the queue.`)}
          />
        ))}
      </ul>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {single && <SongDetails key={single.id} song={single} />}
      {picked.length > 0 && (
        <section aria-label="Batch edit" className="panel-float sticky bottom-3 space-y-2 rounded-xl p-3">
          <p className="text-sm">
            {picked.length} selected · {formatTime(picked.reduce((sum, id) => sum + selectedSeconds(id), 0))}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Add selected to playlist"
              className={field}
              value={batch.playlist}
              onChange={(e) => setBatch({ ...batch, playlist: e.target.value })}
            >
              <option value="">Choose a playlist…</option>
              {playlists.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={!batch.playlist || library.busy}
              onClick={() =>
                void runBatch(async () => {
                  const target = playlists.find((p) => p.id === batch.playlist);
                  if (target) {
                    await library.updatePlaylist(target.id, {
                      songs: [...target.songs, ...picked],
                      overrides: [...overridesFor(target.songs.length, target.overrides), ...picked.map(() => null)],
                    });
                  }
                  setMessage(`Added ${picked.length} songs to ${target?.name ?? "the playlist"}.`);
                })
              }
            >
              Add to playlist
            </Button>
            {newPlaylist === null ? (
              <Button variant="outline" disabled={library.busy} onClick={() => setNewPlaylist("")}>
                New playlist from selected…
              </Button>
            ) : (
              <>
                <input
                  aria-label="Name for the new playlist"
                  placeholder="New playlist name"
                  className={field}
                  value={newPlaylist}
                  onChange={(e) => setNewPlaylist(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newPlaylist.trim()) void createFromSelected();
                  }}
                />
                <Button disabled={!newPlaylist.trim() || library.busy} onClick={() => void createFromSelected()}>
                  Create playlist
                </Button>
                <Button variant="outline" onClick={() => setNewPlaylist(null)}>
                  Cancel
                </Button>
              </>
            )}
            <input aria-label="Colour for selected" type="color" value={batch.colour} onChange={(e) => setBatch({ ...batch, colour: e.target.value })} />
            <Button variant="outline" disabled={library.busy} onClick={() => void library.organiseSongs(picked, { color: batch.colour })}>
              Set colour
            </Button>
            <input
              aria-label="Keywords for selected"
              placeholder="Replace keywords, comma separated"
              className={field}
              value={batch.keywords}
              onChange={(e) => setBatch({ ...batch, keywords: e.target.value })}
            />
            <Button variant="outline" disabled={library.busy} onClick={() => void library.organiseSongs(picked, { keywords: parseKeywords(batch.keywords) })}>
              Set keywords
            </Button>
            <select
              aria-label="Move selected to folder"
              className={field}
              value={batch.folder}
              onChange={(e) => setBatch({ ...batch, folder: e.target.value })}
            >
              <option value="">Choose a folder…</option>
              <option value="none">Library root</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={!batch.folder || library.busy}
              onClick={() => void library.organiseSongs(picked, { folderId: batch.folder === "none" ? null : batch.folder })}
            >
              Move to folder
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" disabled={library.busy} onClick={() => setAnalysing("selected")}>
              {analysisRunning ? "Analysis running…" : "Analyse selected…"}
            </Button>
            <Button variant="outline" onClick={() => setSelected(new Set())}>
              Clear selection
            </Button>
            {confirm === "batch" ? (
              <>
                <span>Delete {picked.length} songs and remove them from all playlists?</span>
                <Button disabled={library.busy} onClick={() => void deleteSelected()}>
                  Confirm delete
                </Button>
                <Button variant="outline" onClick={() => setConfirm("")}>
                  Keep songs
                </Button>
              </>
            ) : (
              <Button variant="outline" disabled={library.busy} onClick={() => setConfirm("batch")}>
                Delete selected…
              </Button>
            )}
          </div>
        </section>
      )}
      <AnalyseSongsDialog
        open={analysing !== null}
        onOpenChange={(open) => !open && setAnalysing(null)}
        songs={batchSongs(analysing === "all" ? songs : songs.filter((song) => selected.has(song.id)))}
      />
    </section>
  );
}

function batchSongs(list: readonly LibrarySong[]): BatchSong[] {
  return list.map((song) => ({ id: song.id, title: song.title, settings: song.settings }));
}

const TILE_BARS = [55, 95, 70, 100, 40];
const COLUMNS = "grid grid-cols-[16px_40px_minmax(0,1fr)_72px_64px_56px_auto] items-center gap-3";

function SongTile({ song }: { song: LibrarySong }) {
  return (
    <span
      aria-hidden
      className="flex size-10 items-center justify-center gap-[3px] rounded-md"
      style={{ background: `color-mix(in oklab, ${song.color ?? "#5b6472"} 60%, var(--well))` }}
    >
      {TILE_BARS.map((height, i) => (
        <span key={i} className="w-[3px] rounded-full bg-white/80" style={{ height: `${height * 0.5}%` }} />
      ))}
    </span>
  );
}

function SongRow(props: {
  song: LibrarySong;
  index: number;
  checked: boolean;
  onToggle(): void;
  disabled: boolean;
  confirming: boolean;
  onConfirm(on: boolean): void;
  onDelete(): void;
  onLoad(): void;
  onNext(): void;
  onQueue(): void;
}) {
  const { song, index, checked, disabled, confirming } = props;
  const plays = song.playCount ?? 0;
  const details = [song.artist, song.year ? String(song.year) : "", `${plays} ${plays === 1 ? "play" : "plays"}`, ...(song.keywords ?? [])].filter(Boolean).join(" · ");
  return (
    <li id={`library-row-${index}`} className={cn("group/song rounded-lg px-2 py-1.5 hover:bg-faceplate focus-within:bg-faceplate", checked && "bg-faceplate")}>
      <div className={COLUMNS}>
        <input type="checkbox" aria-label={`Select ${song.title}`} checked={checked} onChange={props.onToggle} />
        <SongTile song={song} />
        <div className="min-w-0">
          <strong className="block truncate text-[14px] font-medium">{song.title}</strong>
          <span className="block truncate text-xs text-silkscreen-3">{details}</span>
        </div>
        <span className="truncate text-sm text-silkscreen-2">{song.key}</span>
        <span className="text-right text-sm text-silkscreen-2 tabular-nums">{song.bpm ? Math.round(song.bpm) : ""}</span>
        <span className="text-right text-sm text-silkscreen-2 tabular-nums">{formatTime(song.duration)}</span>
        <div className="flex items-center gap-1 opacity-60 transition-opacity group-focus-within/song:opacity-100 group-hover/song:opacity-100">
          <Button size="sm" variant="secondary" disabled={disabled} onClick={props.onLoad}>
            Load
          </Button>
          <Button size="sm" variant="ghost" disabled={disabled} onClick={props.onNext}>
            Play next
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`More actions for ${song.title}`}>
                <EllipsisIcon aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={disabled} onSelect={props.onQueue}>
                Add to queue
              </DropdownMenuItem>
              <DropdownMenuItem disabled={disabled} variant="destructive" onSelect={() => props.onConfirm(true)}>
                Delete song…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2 py-2 pl-[84px] text-sm">
          <span>Delete saved audio and remove from all playlists?</span>
          <Button size="sm" variant="destructive" disabled={disabled} onClick={props.onDelete}>
            Confirm delete
          </Button>
          <Button size="sm" variant="ghost" onClick={() => props.onConfirm(false)}>
            Keep song
          </Button>
        </div>
      )}
    </li>
  );
}
