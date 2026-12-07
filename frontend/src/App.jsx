import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "https://soniq-music-4fds.onrender.com";


function audioUrl(path) {
  if (!path) return "";
  return path.startsWith("http") ? path : `${API}${path}`;
}

function coverUrl(path) {
  if (!path) return "";
  return path.startsWith("http") ? path : `${API}${path}`;
}

function TrackCard({ song, index, active, onPlay }) {
  return (
    <article className={`track-card ${active ? "track-card-active" : ""}`}>
      <button
        className={`track-art art-${index % 6} ${song.coverImage ? "has-cover" : ""}`}
        onClick={onPlay}
        aria-label={`Play ${song.title}`}
      >
        {song.coverImage ? (
          <img
            className="track-cover-image"
            src={coverUrl(song.coverImage)}
            alt={`${song.album || song.title} cover`}
            loading="lazy"
          />
        ) : (
          <span className="art-symbol">♫</span>
        )}
        <span className="art-play">▶</span>
      </button>
      <div className="track-info">
        <strong title={song.title}>{song.title}</strong>
        <span title={song.artist}>{song.artist}</span>
      </div>
      <div className="track-meta">
        <span>{song.genre || "Track"}</span>
        <button onClick={onPlay} aria-label={`Play ${song.title}`}>•••</button>
      </div>
    </article>
  );
}

export default function App() {
  const [songs, setSongs] = useState([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [currentSong, setCurrentSong] = useState(null);
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("music-user"));
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [activeView, setActiveView] = useState(() => {
    try {
      const savedUser = JSON.parse(localStorage.getItem("music-user"));
      if (savedUser?.role === "admin") return "admin";
      if (savedUser?.role === "artist") return "studio";
      return "listen";
    } catch {
      return "listen";
    }
  });
  const [adminStats, setAdminStats] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminSearch, setAdminSearch] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminNotice, setAdminNotice] = useState("");
  const [busyUserId, setBusyUserId] = useState("");
  const [roleDrafts, setRoleDrafts] = useState({});
  const [artistData, setArtistData] = useState(null);
  const [artistLoading, setArtistLoading] = useState(false);
  const [artistError, setArtistError] = useState("");
  const [artistNotice, setArtistNotice] = useState("");
  const [uploadingSong, setUploadingSong] = useState(false);
  const [busySongId, setBusySongId] = useState("");
  const playedSongRef = useRef("");

  const visibleAdminUsers = useMemo(() => {
    const query = adminSearch.trim().toLowerCase();
    if (!query) return adminUsers;
    return adminUsers.filter((adminUser) =>
      [adminUser.name, adminUser.email, adminUser.role]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [adminSearch, adminUsers]);
  const firstName = user?.name?.trim().split(/\s+/)[0] || "";
  const featuredSong = songs.length
    ? songs[featuredIndex % songs.length]
    : null;
  const heroTarget = !user
    ? "#account"
    : activeView === "admin"
      ? "#admin"
      : activeView === "studio"
        ? "#studio"
        : "#collection";
  const heroAction = !user
    ? "Sign in"
    : activeView === "admin"
      ? "Open dashboard"
      : activeView === "studio"
        ? "Open artist studio"
        : "Browse songs";

  useEffect(() => {
    if (!user?.token) {
      setSongs([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);

      try {
        const params = new URLSearchParams({ page: "1", limit: "100" });
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch(`${API}/api/songs?${params}`, {
          headers: { Authorization: `Bearer ${user.token}` },
          signal: controller.signal,
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load songs.");

        setSongs(data.songs || []);
        setMessage("");
      } catch (error) {
        if (error.name !== "AbortError") {
          setMessage(error.message || "Could not load songs.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, user?.token]);

  useEffect(() => {
    if (songs.length < 2) {
      setFeaturedIndex(0);
      return undefined;
    }

    const timer = window.setInterval(() => {
      setFeaturedIndex((index) => (index + 1) % songs.length);
    }, 10000);

    return () => window.clearInterval(timer);
  }, [songs.length]);

  const loadAdminData = useCallback(async (token = user?.token) => {
    if (!token) return;
    setAdminLoading(true);
    setAdminError("");

    try {
      const options = { headers: { Authorization: `Bearer ${token}` } };
      const [statsResponse, usersResponse] = await Promise.all([
        fetch(`${API}/api/admin/stats`, options),
        fetch(`${API}/api/admin/users`, options),
      ]);
      const [statsData, usersData] = await Promise.all([
        statsResponse.json(),
        usersResponse.json(),
      ]);

      if (!statsResponse.ok) {
        throw new Error(statsData.message || "Could not load dashboard statistics.");
      }
      if (!usersResponse.ok) {
        throw new Error(usersData.message || "Could not load users.");
      }

      setAdminStats(statsData);
      setAdminUsers(usersData.users || []);
    } catch (error) {
      setAdminError(error.message || "Could not load admin data.");
    } finally {
      setAdminLoading(false);
    }
  }, [user?.token]);

  useEffect(() => {
    if (user?.role === "admin") {
      loadAdminData(user.token);
    } else {
      setAdminStats(null);
      setAdminUsers([]);
    }
  }, [user?.role, user?.token, loadAdminData]);

  const loadArtistData = useCallback(async (token = user?.token) => {
    if (!token) return;
    setArtistLoading(true);
    setArtistError("");

    try {
      const response = await fetch(`${API}/api/songs/my-songs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load your songs.");
      setArtistData(data);
    } catch (error) {
      setArtistError(error.message || "Could not load artist data.");
    } finally {
      setArtistLoading(false);
    }
  }, [user?.token]);

  useEffect(() => {
    if (user?.role === "artist") {
      loadArtistData(user.token);
    } else {
      setArtistData(null);
    }
  }, [user?.role, user?.token, loadArtistData]);

  async function handleAuth(event) {
    event.preventDefault();
    setMessage("");

    const formElement = event.currentTarget;
    const fields = Object.fromEntries(new FormData(formElement).entries());

    try {
      const response = await fetch(`${API}/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not sign in.");

      const session = { ...data.user, token: data.token };
      setUser(session);
      setActiveView(
        session.role === "admin"
          ? "admin"
          : session.role === "artist"
            ? "studio"
            : "listen"
      );
      localStorage.setItem("music-user", JSON.stringify(session));
      setMessage("");
      formElement.reset();
    } catch (error) {
      setMessage(error.message || "Could not sign in.");
    }
  }

  async function manageUser(targetUser, action) {
    if (action === "delete") {
      const confirmed = window.confirm(
        `Delete ${targetUser.name}'s account? Their uploaded songs will also be removed.`
      );
      if (!confirmed) return;
    }

    const route =
      action === "delete"
        ? `${API}/api/admin/users/${targetUser._id}`
        : `${API}/api/admin/users/${targetUser._id}/${action}`;
    const method = action === "delete" ? "DELETE" : "PATCH";

    setBusyUserId(targetUser._id);
    setAdminError("");
    setAdminNotice("");

    try {
      const response = await fetch(route, {
        method,
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update this account.");

      setAdminNotice(data.message || "Account updated.");
      await loadAdminData(user.token);
    } catch (error) {
      setAdminError(error.message || "Could not update this account.");
    } finally {
      setBusyUserId("");
    }
  }

  async function saveUserRole(targetUser) {
    const role = roleDrafts[targetUser._id] ?? targetUser.role;
    if (role === targetUser.role) return;

    setBusyUserId(targetUser._id);
    setAdminError("");
    setAdminNotice("");

    try {
      const response = await fetch(
        `${API}/api/admin/users/${targetUser._id}/role`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${user.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ role }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not change this user's role.");

      setRoleDrafts((drafts) => ({ ...drafts, [targetUser._id]: role }));
      setAdminNotice(data.message || "User role updated.");
      await loadAdminData(user.token);
    } catch (error) {
      setAdminError(error.message || "Could not change this user's role.");
    } finally {
      setBusyUserId("");
    }
  }

  async function handleSongUpload(event) {
    event.preventDefault();
    setArtistError("");
    setArtistNotice("");
    setUploadingSong(true);

    const formElement = event.currentTarget;
    try {
      const response = await fetch(`${API}/api/songs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
        body: new FormData(formElement),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not upload this song.");

      formElement.reset();
      setArtistNotice("Song uploaded successfully.");
      await loadArtistData(user.token);
    } catch (error) {
      setArtistError(error.message || "Could not upload this song.");
    } finally {
      setUploadingSong(false);
    }
  }

  async function deleteArtistSong(song) {
    const confirmed = window.confirm(
      `Delete “${song.title}”? This removes the song and its uploaded audio file.`
    );
    if (!confirmed) return;

    setBusySongId(song._id);
    setArtistError("");
    setArtistNotice("");

    try {
      const response = await fetch(`${API}/api/songs/${song._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete this song.");

      if (currentSong?._id === song._id) setCurrentSong(null);
      setArtistNotice(data.message || "Song deleted.");
      await loadArtistData(user.token);
    } catch (error) {
      setArtistError(error.message || "Could not delete this song.");
    } finally {
      setBusySongId("");
    }
  }

  function playSong(song) {
    playedSongRef.current = "";
    setCurrentSong(song);
  }

  async function recordCurrentPlay() {
    if (!user?.token || !currentSong || playedSongRef.current === currentSong._id) {
      return;
    }

    playedSongRef.current = currentSong._id;
    try {
      const response = await fetch(`${API}/api/songs/${currentSong._id}/play`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!response.ok) {
        playedSongRef.current = "";
        return;
      }
      if (user.role === "artist") {
        await loadArtistData(user.token);
      }
    } catch {
      playedSongRef.current = "";
    }
  }

  function signOut() {
    setUser(null);
    setSongs([]);
    setCurrentSong(null);
    localStorage.removeItem("music-user");
    setActiveView("listen");
    playedSongRef.current = "";
    setMessage("");
  }

  return (
    <main className="music-app">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-icon" aria-hidden="true">S</span>
          <span className="brand-name">SONIQ <span className="brand-light">App</span></span>
        </a>

        <nav className="top-nav">
          {user && (
            <button
              className={activeView === "listen" ? "nav-selected" : ""}
              onClick={() => setActiveView("listen")}
            >
              Listen
            </button>
          )}
          {user?.role === "admin" && (
            <button
              className={activeView === "admin" ? "nav-selected" : ""}
              onClick={() => setActiveView("admin")}
            >
              Admin
            </button>
          )}
          {user?.role === "artist" && (
            <button
              className={activeView === "studio" ? "nav-selected" : ""}
              onClick={() => setActiveView("studio")}
            >
              Artist Studio
            </button>
          )}
          {user && activeView === "listen" && <a href="#collection">Collection</a>}
        </nav>

        <div className="topbar-right">
          <label className="search">
            <span>⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={user ? "Search songs or artists" : "Sign in to search"}
              disabled={!user}
              aria-label="Search songs or artists"
            />
            <kbd>⌘ K</kbd>
          </label>

          {user ? (
            <button className="profile-button" onClick={signOut} title="Sign out">
              <span className="profile-avatar">{user.name?.[0]?.toUpperCase() || "U"}</span>
              <span className="profile-name">{user.name}</span>
              <span className="profile-chevron">⌄</span>
            </button>
          ) : (
            <a className="header-signin" href="#account">Sign in <span>↗</span></a>
          )}
        </div>
      </header>

      <div className="page-content" id="listen">
        <section className="welcome">
          <div className="welcome-copy">
            <div className="hero-kicker">{user ? "MUSIC LIBRARY" : "MUSIC APP"}</div>
            <h1>
              {user ? <>Good to see you,<br /><em>{firstName}.</em></> : <>Your music.<br /><em>On your terms.</em></>}
            </h1>
            <p>
              {user
                ? "Pick something from your library."
                : "Sign in to browse your library and play a song."}
            </p>
            <a className="primary-button" href={heroTarget}>
              {heroAction} <span>↗</span>
            </a>
          </div>

          <div className="welcome-visual">
            {featuredSong ? (
              <div className="welcome-feature" key={featuredSong._id}>
                <div className="welcome-cover">
                  {featuredSong.coverImage ? (
                    <img
                      key={featuredSong._id}
                      src={coverUrl(featuredSong.coverImage)}
                      alt={`${featuredSong.album || featuredSong.title} cover`}
                    />
                  ) : (
                    <span>{featuredSong.title?.slice(0, 1)?.toUpperCase() || "♪"}</span>
                  )}
                </div>
                <div className="welcome-feature-info">
                  <span className="feature-label">IN YOUR LIBRARY</span>
                  <strong title={featuredSong.title}>{featuredSong.title}</strong>
                  <small title={featuredSong.artist}>{featuredSong.artist}</small>
                  <button className="feature-play" onClick={() => playSong(featuredSong)}>
                    Play track <span>↗</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="welcome-feature-empty">
                <span className="feature-label">YOUR LIBRARY</span>
                <p>{loading ? "Loading your songs…" : "Your songs will appear here."}</p>
              </div>
            )}
          </div>
        </section>

        {user?.role === "admin" && activeView === "admin" ? (
          <section className="admin-dashboard" id="admin">
            <div className="admin-heading">
              <div>
                <span className="overline">ADMINISTRATION</span>
                <h2>Dashboard</h2>
                <p>Review site activity and manage member accounts.</p>
              </div>
              <button
                className="admin-refresh"
                onClick={() => loadAdminData(user.token)}
                disabled={adminLoading}
              >
                {adminLoading ? "Refreshing…" : "↻ Refresh"}
              </button>
            </div>

            {adminError && <div className="notice admin-notice">{adminError}</div>}
            {adminNotice && <div className="admin-success">{adminNotice}</div>}

            <div className="stats-grid">
              <article className="stat-card">
                <span>TOTAL USERS</span>
                <strong>{adminStats?.totalUsers ?? "—"}</strong>
                <small>All registered accounts</small>
              </article>
              <article className="stat-card">
                <span>LISTENERS</span>
                <strong>{adminStats?.totalNormalUsers ?? "—"}</strong>
                <small>Listener accounts</small>
              </article>
              <article className="stat-card">
                <span>ARTISTS</span>
                <strong>{adminStats?.totalMusicians ?? "—"}</strong>
                <small>Artist accounts</small>
              </article>
              <article className="stat-card">
                <span>SONGS</span>
                <strong>{adminStats?.totalSongs ?? "—"}</strong>
                <small>{adminStats?.suspendedUsers ?? 0} suspended users</small>
              </article>
            </div>

            <div className="admin-users-heading">
              <div>
                <span className="overline">ACCOUNT CONTROLS</span>
                <h3>Users</h3>
              </div>
              <label className="admin-search">
                <span>⌕</span>
                <input
                  value={adminSearch}
                  onChange={(event) => setAdminSearch(event.target.value)}
                  placeholder="Find a user"
                  aria-label="Find a user"
                />
              </label>
            </div>

            <div className="users-table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>ACCOUNT</th>
                    <th>ROLE</th>
                    <th>STATUS</th>
                    <th>JOINED</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAdminUsers.map((adminUser) => (
                    <tr key={adminUser._id}>
                      <td>
                        <div className="admin-user-cell">
                          <span className="admin-avatar">
                            {adminUser.name?.[0]?.toUpperCase() || "U"}
                          </span>
                          <span>
                            <strong>{adminUser.name}</strong>
                            <small>{adminUser.email}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        {adminUser.role === "admin" ? (
                          <span className="role-badge">admin</span>
                        ) : (
                          <div className="role-editor">
                            <select
                              value={roleDrafts[adminUser._id] ?? adminUser.role}
                              aria-label={`Role for ${adminUser.name}`}
                              disabled={busyUserId === adminUser._id}
                              onChange={(event) =>
                                setRoleDrafts((drafts) => ({
                                  ...drafts,
                                  [adminUser._id]: event.target.value,
                                }))
                              }
                            >
                              <option value="user">Listener</option>
                              <option value="artist">Artist</option>
                            </select>
                            <button
                              className="save-role-action"
                              disabled={
                                busyUserId === adminUser._id ||
                                (roleDrafts[adminUser._id] ?? adminUser.role) === adminUser.role
                              }
                              onClick={() => saveUserRole(adminUser)}
                            >
                              {busyUserId === adminUser._id ? "Saving…" : "Save"}
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${adminUser.isSuspended ? "suspended" : "active"}`}>
                          <i />
                          {adminUser.isSuspended ? "Suspended" : "Active"}
                        </span>
                      </td>
                      <td className="joined-date">
                        {adminUser.createdAt
                          ? new Date(adminUser.createdAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td>
                        {adminUser.role === "admin" ? (
                          <span className="protected-label">Protected</span>
                        ) : (
                          <div className="user-actions">
                            <button
                              className="status-action"
                              disabled={busyUserId === adminUser._id}
                              onClick={() =>
                                manageUser(
                                  adminUser,
                                  adminUser.isSuspended ? "activate" : "suspend"
                                )
                              }
                            >
                              {adminUser.isSuspended ? "Activate" : "Suspend"}
                            </button>
                            <button
                              className="delete-action"
                              disabled={busyUserId === adminUser._id}
                              onClick={() => manageUser(adminUser, "delete")}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!adminLoading && visibleAdminUsers.length === 0 && (
                <div className="admin-empty">
                  {adminUsers.length ? "No users match that search." : "No users found."}
                </div>
              )}
            </div>
          </section>
        ) : user?.role === "artist" && activeView === "studio" ? (
          <section className="artist-studio" id="studio">
            <div className="admin-heading">
              <div>
                <span className="overline">ARTIST SPACE</span>
                <h2>Artist Studio</h2>
                <p>Upload music, manage your tracks, and follow your audience.</p>
              </div>
              <button
                className="admin-refresh"
                onClick={() => loadArtistData(user.token)}
                disabled={artistLoading}
              >
                {artistLoading ? "Refreshing…" : "↻ Refresh"}
              </button>
            </div>

            {artistError && <div className="notice admin-notice">{artistError}</div>}
            {artistNotice && <div className="admin-success">{artistNotice}</div>}

            <div className="stats-grid artist-stats">
              <article className="stat-card">
                <span>YOUR SONGS</span>
                <strong>{artistData?.totalSongs ?? "—"}</strong>
                <small>Tracks in your catalogue</small>
              </article>
              <article className="stat-card">
                <span>TOTAL PLAYS</span>
                <strong>{artistData?.totalPlays ?? "—"}</strong>
                <small>Playback starts across your songs</small>
              </article>
              <article className="stat-card">
                <span>UNIQUE LISTENERS</span>
                <strong>{artistData?.totalListeners ?? "—"}</strong>
                <small>Signed-in listeners across your songs</small>
              </article>
            </div>

            <div className="artist-workspace">
              <form className="upload-panel" onSubmit={handleSongUpload}>
                <div className="panel-heading">
                  <span className="overline">ADD TO YOUR CATALOGUE</span>
                  <h3>Upload a song</h3>
                </div>
                <label>
                  Song title
                  <input name="title" required maxLength="120" placeholder="Track title" />
                </label>
                <label>
                  Artist name
                  <input name="artist" required maxLength="120" defaultValue={user.name} placeholder="Artist name" />
                </label>
                <div className="upload-fields-row">
                  <label>
                    Album
                    <input name="album" maxLength="120" placeholder="Optional" />
                  </label>
                  <label>
                    Genre
                    <input name="genre" maxLength="60" placeholder="e.g. Pop" />
                  </label>
                </div>
                <label>
                  Cover image URL
                  <input name="coverImage" type="url" placeholder="Optional HTTPS image link" />
                </label>
                <label className="audio-file-label">
                  Audio file
                  <input name="audio" type="file" accept="audio/*" required />
                </label>
                <button className="primary-button form-button" type="submit" disabled={uploadingSong}>
                  {uploadingSong ? "Uploading…" : "Upload song"} <span>↑</span>
                </button>
              </form>

              <div className="artist-catalogue">
                <div className="artist-catalogue-heading">
                  <div>
                    <span className="overline">YOUR MUSIC</span>
                    <h3>Manage songs</h3>
                  </div>
                  <span className="result-count">{artistData?.totalSongs ?? 0} TRACKS</span>
                </div>

                {artistLoading ? (
                  <div className="empty-state">Loading your songs…</div>
                ) : artistData?.songs?.length ? (
                  <div className="artist-song-list">
                    {artistData.songs.map((song) => (
                      <article className="artist-song-row" key={song._id}>
                        <button
                          className="artist-song-play"
                          onClick={() => playSong(song)}
                          aria-label={`Play ${song.title}`}
                        >
                          {song.coverImage ? (
                            <img src={coverUrl(song.coverImage)} alt="" />
                          ) : "♫"}
                        </button>
                        <div className="artist-song-info">
                          <strong>{song.title}</strong>
                          <small>{song.album || song.genre || "Single"}</small>
                        </div>
                        <div className="artist-song-metric">
                          <strong>{song.playCount ?? 0}</strong>
                          <small>plays</small>
                        </div>
                        <div className="artist-song-metric">
                          <strong>{song.listenerCount ?? 0}</strong>
                          <small>listeners</small>
                        </div>
                        <button
                          className="delete-action artist-delete"
                          onClick={() => deleteArtistSong(song)}
                          disabled={busySongId === song._id}
                        >
                          {busySongId === song._id ? "Deleting…" : "Delete"}
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">Your uploaded songs will appear here.</div>
                )}
              </div>
            </div>
          </section>
        ) : user && activeView === "listen" ? (
          <section className="collection" id="collection">
            <div className="section-title">
              <div>
                <span className="overline">YOUR COLLECTION</span>
                <h2>All songs</h2>
              </div>
              <span className="result-count">
                {songs.length} {songs.length === 1 ? "TRACK" : "TRACKS"}
              </span>
            </div>

            {loading ? (
              <div className="empty-state">Loading your songs…</div>
            ) : message ? (
              <div className="empty-state">{message}</div>
            ) : songs.length ? (
              <div className="track-grid">
                {songs.map((song, index) => (
                  <TrackCard
                    key={song._id}
                    song={song}
                    index={index}
                    active={currentSong?._id === song._id}
                    onPlay={() => playSong(song)}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                {search.trim()
                  ? "No songs match your search."
                  : "No songs are available yet."}
              </div>
            )}
          </section>
        ) : !user ? (
          <section className="collection locked-collection">
            <div className="section-title">
              <div>
                <span className="overline">YOUR COLLECTION</span>
                <h2>A little something for your ears</h2>
              </div>
              <span className="lock-icon">⌑</span>
            </div>
            <div className="empty-state">
              Sign in or create an account to see the songs.
            </div>
          </section>
        ) : null}

        {!user && (
          <section className="account-section" id="account">
            <div className="account-copy">
              <span className="overline">YOUR MUSIC, YOUR WAY</span>
              <h2>{mode === "login" ? "Pick up where you left off." : "Make room for more music."}</h2>
              <p>
                {mode === "login"
                  ? "Sign in to see your collection."
                  : "Create an account to start listening."}
              </p>
            </div>

            <form className="account-form" onSubmit={handleAuth}>
              {mode === "register" && (
                <input name="name" placeholder="Your name" required minLength="2" />
              )}
              <input name="email" type="email" placeholder="Email address" required />
              <input
                name="password"
                type="password"
                placeholder="Password (at least 8 characters)"
                required
                minLength="8"
              />
              <button className="primary-button form-button" type="submit">
                {mode === "login" ? "Sign in" : "Create account"} <span>→</span>
              </button>
              <button
                className="form-switch"
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setMessage("");
                }}
              >
                {mode === "login"
                  ? "New here? Create an account"
                  : "Already have an account? Sign in"}
              </button>
              {message && <div className="form-message">{message}</div>}
            </form>
          </section>
        )}
      </div>

      {user && currentSong && (
        <footer className="player-bar">
          <div className="player-track">
            <div className={`player-art ${currentSong.coverImage ? "has-cover" : ""}`}>
              {currentSong.coverImage ? (
                <img
                  src={coverUrl(currentSong.coverImage)}
                  alt=""
                />
              ) : (
                "♫"
              )}
            </div>
            <div className="player-track-copy">
              <strong>{currentSong.title}</strong>
              <span>{currentSong.artist}</span>
            </div>
          </div>

          <div className="player-main">
            <span className="now-playing"><i /> NOW PLAYING</span>
            <audio
              key={currentSong._id}
              controls
              autoPlay
              src={audioUrl(currentSong.audioUrl)}
              onPlay={recordCurrentPlay}
              onEnded={() => {
                playedSongRef.current = "";
              }}
              onError={() => setMessage("Could not play this track. Check that its audio file exists.")}
            />
          </div>

          <button
            className="player-close"
            onClick={() => setCurrentSong(null)}
            aria-label="Close player"
          >
            ×
          </button>
        </footer>
      )}
    </main>
  );
}
