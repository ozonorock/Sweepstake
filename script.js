/*
==========================================================================
RAZBAZ WORLD CUP SWEEPSTAKE SCRIPT
==========================================================================
This file fetches World Cup API data, calculates each sweepstake member's
ranking, renders the leaderboard, and keeps the upcoming-match ribbon working.
*/

/* -----------------------------------------------------------------------
   Configuration
------------------------------------------------------------------------ */

const API_ENDPOINTS = {
    teams: "https://worldcup26.ir/get/teams",
    groups: "https://worldcup26.ir/get/groups",
    games: "https://worldcup26.ir/get/games",
    stadiums: "https://worldcup26.ir/get/stadiums"
};

const CACHE_KEYS = {
    teams: "wc2026_teams",
    groups: "wc2026_groups",
    games: "wc2026_games",
    stadiums: "wc2026_stadiums"
};

const AUTO_REFRESH_MS = 5 * 60 * 1000;
const DISPLAY_TIME_ZONE = "Europe/London";
const FALLBACK_TIME_ZONE = "UTC";

// Names used in the family draw that differ from the API's official names.
const teamAliases = {
    Morocc: "Morocco",
    Bosnia: "Bosnia and Herzegovina",
    Korea: "South Korea",
    USA: "United States",
    Congo: "Democratic Republic of the Congo"
};

// Sweepstake draw. Keep the display names here exactly as you want them shown.
const members = [
    { name: "Mummy", teams: ["Morocc", "Colombia", "Bosnia", "Saudi Arabia"] },
    { name: "Martin", teams: ["France", "Austria", "Korea", "Paraguay"] },
    { name: "Rachel", teams: ["Belgium", "Australia", "Algeria", "New Zealand"] },
    { name: "Rebecca", teams: ["England", "South Africa", "Iraq", "Czech Republic"] },
    { name: "Susie", teams: ["Argentina", "Panama", "Norway", "Egypt"] },
    { name: "Ivan", teams: ["Netherlands", "Japan", "Uzbekistan", "Cape Verde"] },
    { name: "Day", teams: ["Spain", "Ghana", "Switzerland", "Qatar"] },
    { name: "Michelle", teams: ["Brazil", "Croatia", "Turkey", "Ecuador"] },
    { name: "Pun", teams: ["Germany", "Curaçao", "Scotland", "Tunisia"] },
    { name: "Erika", teams: ["Portugal", "Uruguay", "Senegal", "Sweden"] },
    { name: "Erin", teams: ["Canada", "Congo", "Iran", "Mexico"] },
    { name: "Alana", teams: ["USA", "Ivory Coast", "Jordan", "Haiti"] }
];

// Stadium IDs are resolved through the stadium API. The API does not provide
// timezones directly, so we infer them from the known host city names.
const stadiumTimeZoneByCity = {
    "Mexico City": "America/Mexico_City",
    Guadalajara: "America/Mexico_City",
    Monterrey: "America/Monterrey",
    Houston: "America/Chicago",
    Dallas: "America/Chicago",
    "Kansas City": "America/Chicago",
    Atlanta: "America/New_York",
    Miami: "America/New_York",
    Boston: "America/New_York",
    Philadelphia: "America/New_York",
    "New York": "America/New_York",
    Toronto: "America/Toronto",
    Vancouver: "America/Vancouver",
    Seattle: "America/Los_Angeles",
    "San Francisco": "America/Los_Angeles",
    "Los Angeles": "America/Los_Angeles"
};

// State for the upcoming-match ribbon carousel/swipe behaviour.
const ribbonState = {
    matches: [],
    startIndex: 0,
    touchStartX: 0,
    touchStartY: 0
};

/* -----------------------------------------------------------------------
   Small utilities
------------------------------------------------------------------------ */

function setDataStatus(message) {
    const statusElement = document.getElementById("dataStatus");
    if (statusElement) statusElement.textContent = message;
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function isFinished(match) {
    return match?.finished === "TRUE";
}

function toTeamId(value) {
    return String(value);
}

function getWinner(match) {
    const homeScore = Number(match.home_score);
    const awayScore = Number(match.away_score);

    if (homeScore > awayScore) return toTeamId(match.home_team_id);
    if (awayScore > homeScore) return toTeamId(match.away_team_id);
    return null;
}

function getLoser(match) {
    const homeScore = Number(match.home_score);
    const awayScore = Number(match.away_score);

    if (homeScore > awayScore) return toTeamId(match.away_team_id);
    if (awayScore > homeScore) return toTeamId(match.home_team_id);
    return null;
}

/* -----------------------------------------------------------------------
   Date and timezone helpers for the match ribbon
------------------------------------------------------------------------ */

function getStadiumTimeZone(stadium) {
    if (!stadium) return FALLBACK_TIME_ZONE;

    const searchableText = [stadium.city_en, stadium.name_en, stadium.fifa_name]
        .filter(Boolean)
        .join(" ");

    const matchingCity = Object.keys(stadiumTimeZoneByCity)
        .find(city => searchableText.includes(city));

    return matchingCity ? stadiumTimeZoneByCity[matchingCity] : FALLBACK_TIME_ZONE;
}

function buildStadiumLookup(stadiums) {
    return (stadiums || []).reduce((lookup, stadium) => {
        lookup[toTeamId(stadium.id)] = {
            ...stadium,
            timeZone: getStadiumTimeZone(stadium)
        };
        return lookup;
    }, {});
}

function parseWorldCupLocalDate(value) {
    if (!value) return null;

    const match = String(value).trim().match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/
    );

    if (!match) return null;

    const [, month, day, year, hour = "0", minute = "0"] = match;
    return {
        year: Number(year),
        month: Number(month),
        day: Number(day),
        hour: Number(hour),
        minute: Number(minute)
    };
}

function getTimeZoneParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    }).formatToParts(date);

    const values = Object.fromEntries(
        parts
            .filter(part => part.type !== "literal")
            .map(part => [part.type, Number(part.value)])
    );

    return {
        year: values.year,
        month: values.month,
        day: values.day,
        hour: values.hour === 24 ? 0 : values.hour,
        minute: values.minute,
        second: values.second
    };
}

// Converts a local stadium kick-off time into the equivalent JavaScript Date.
function zonedLocalTimeToDate(localDateParts, timeZone) {
    let utcDate = new Date(Date.UTC(
        localDateParts.year,
        localDateParts.month - 1,
        localDateParts.day,
        localDateParts.hour,
        localDateParts.minute,
        0
    ));

    // Iterate because timezone offsets vary by location and daylight saving.
    for (let i = 0; i < 3; i++) {
        const zoneParts = getTimeZoneParts(utcDate, timeZone);
        const targetUtc = Date.UTC(
            localDateParts.year,
            localDateParts.month - 1,
            localDateParts.day,
            localDateParts.hour,
            localDateParts.minute,
            0
        );
        const actualUtc = Date.UTC(
            zoneParts.year,
            zoneParts.month - 1,
            zoneParts.day,
            zoneParts.hour,
            zoneParts.minute,
            zoneParts.second
        );

        utcDate = new Date(utcDate.getTime() + targetUtc - actualUtc);
    }

    return utcDate;
}

function parseWorldCupDate(value, timeZone = FALLBACK_TIME_ZONE) {
    if (!value) return null;

    const raw = String(value).trim();
    const localDateParts = parseWorldCupLocalDate(raw);

    if (localDateParts) {
        return zonedLocalTimeToDate(localDateParts, timeZone);
    }

    // ISO-like values without a timezone are treated as UTC to avoid browser
    // local-time differences between users.
    const normalized = raw.replace(" ", "T");
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized);
    const date = new Date(hasTimezone ? normalized : `${normalized}Z`);

    return Number.isNaN(date.getTime()) ? null : date;
}

function getMatchDate(match, stadiumLookup = {}) {
    const stadium = stadiumLookup[toTeamId(match.stadium_id)];
    const timeZone = stadium?.timeZone || FALLBACK_TIME_ZONE;
    const rawDate = match.date_time || match.datetime || match.local_date ||
        match.gmt_date || match.utc_date || match.date;

    return parseWorldCupDate(rawDate, timeZone);
}

function formatMatchDateTime(date) {
    if (!date) return "Date TBC • GMT+1";

    const dateText = new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: DISPLAY_TIME_ZONE
    }).format(date);

    const timeText = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: DISPLAY_TIME_ZONE
    }).format(date);

    return `${dateText} • ${timeText} GMT+1`;
}

/* -----------------------------------------------------------------------
   API loading and caching
------------------------------------------------------------------------ */

async function fetchWithCache(url, cacheKey) {
    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`${url} returned ${response.status}`);
        }

        const data = await response.json();
        localStorage.setItem(cacheKey, JSON.stringify(data));
        return data;
    } catch (error) {
        console.warn(`Failed to fetch ${url}, using cache if available.`, error);

        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            setDataStatus("Showing cached World Cup data");
            return JSON.parse(cached);
        }

        throw error;
    }
}

async function fetchWorldCupData() {
    const [teamsData, groupsData, gamesData, stadiumsData] = await Promise.all([
        fetchWithCache(API_ENDPOINTS.teams, CACHE_KEYS.teams),
        fetchWithCache(API_ENDPOINTS.groups, CACHE_KEYS.groups),
        fetchWithCache(API_ENDPOINTS.games, CACHE_KEYS.games),
        fetchWithCache(API_ENDPOINTS.stadiums, CACHE_KEYS.stadiums)
    ]);

    return {
        teams: teamsData.teams || [],
        groups: groupsData.groups || [],
        games: gamesData.games || [],
        stadiums: stadiumsData.stadiums || []
    };
}

/* -----------------------------------------------------------------------
   Ranking calculations
------------------------------------------------------------------------ */

function createEmptyStats(member) {
    return {
        name: member.name,
        teams: member.teams,
        winner: 0,
        runnerUp: 0,
        third: 0,
        fourth: 0,
        finalists: 0,
        semifinalists: 0,
        quarterfinalists: 0,
        last16: 0,
        last32: 0,
        groupPoints: 0,
        groupGD: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        overallGD: 0,
        teamDetails: []
    };
}

function createEmptyTeamStats(teamName) {
    return {
        team: teamName,
        wins: 0,
        draws: 0,
        losses: 0,
        gd: 0,
        groupPoints: 0,
        groupGD: 0,
        stageRank: 0,
        stageLabel: "Group Stage",
        winner: 0,
        runnerUp: 0,
        third: 0,
        fourth: 0,
        finalists: 0,
        semifinalists: 0,
        quarterfinalists: 0,
        last16: 0,
        last32: 0,
        matches: []
    };
}

function sortRanking(a, b) {
    return (
        b.winner - a.winner ||
        b.runnerUp - a.runnerUp ||
        b.third - a.third ||
        b.fourth - a.fourth ||
        b.finalists - a.finalists ||
        b.semifinalists - a.semifinalists ||
        b.quarterfinalists - a.quarterfinalists ||
        b.last16 - a.last16 ||
        b.last32 - a.last32 ||
        b.groupPoints - a.groupPoints ||
        b.groupGD - a.groupGD
    );
}

function buildTeamNameLookup(teams) {
    return teams.reduce((lookup, team) => {
        lookup[team.name_en.toLowerCase()] = toTeamId(team.id);
        return lookup;
    }, {});
}

function collectStageTeams(matches) {
    const teams = new Set();

    matches.forEach(match => {
        teams.add(toTeamId(match.home_team_id));
        teams.add(toTeamId(match.away_team_id));
    });

    return teams;
}

function buildKnockoutData(games) {
    const gamesByType = type => games.filter(game => game.type === type);
    const finalMatch = games.find(game => game.type === "final");
    const thirdMatch = games.find(game => game.type === "third");

    return {
        round32Teams: collectStageTeams(gamesByType("r32")),
        round16Teams: collectStageTeams(gamesByType("r16")),
        quarterfinalists: collectStageTeams(gamesByType("qf")),
        semifinalists: collectStageTeams(gamesByType("sf")),
        finalists: finalMatch
            ? collectStageTeams([finalMatch])
            : new Set(),
        winner: isFinished(finalMatch) ? getWinner(finalMatch) : null,
        runnerUp: isFinished(finalMatch) ? getLoser(finalMatch) : null,
        third: isFinished(thirdMatch) ? getWinner(thirdMatch) : null,
        fourth: isFinished(thirdMatch) ? getLoser(thirdMatch) : null
    };
}

function addGroupStats(stats, teamStats, groups, teamId) {
    groups.forEach(group => {
        group.teams.forEach(groupTeam => {
            if (toTeamId(groupTeam.team_id) !== teamId) return;

            const points = Number(groupTeam.pts || 0);
            const goalDifference = Number(groupTeam.gd || 0);

            stats.groupPoints += points;
            stats.groupGD += goalDifference;
            teamStats.groupPoints = points;
            teamStats.groupGD = goalDifference;
        });
    });
}

function addMatchStats(stats, teamStats, games, teamId) {
    games.forEach(game => {
        if (!isFinished(game)) return;

        const homeId = toTeamId(game.home_team_id);
        const awayId = toTeamId(game.away_team_id);
        const isTeamInMatch = homeId === teamId || awayId === teamId;

        if (!isTeamInMatch) return;

        const homeScore = Number(game.home_score);
        const awayScore = Number(game.away_score);
        const isHomeTeam = homeId === teamId;
        const goalDifference = isHomeTeam
            ? homeScore - awayScore
            : awayScore - homeScore;

        teamStats.matches.push({
            id: Number(game.id),
            date: game.local_date,
            stage: game.type,
            homeTeam: game.home_team_name_en,
            awayTeam: game.away_team_name_en,
            homeScore,
            awayScore
        });

        stats.overallGD += goalDifference;
        teamStats.gd += goalDifference;

        if (goalDifference > 0) {
            stats.wins++;
            teamStats.wins++;
        } else if (goalDifference < 0) {
            stats.losses++;
            teamStats.losses++;
        } else {
            stats.draws++;
            teamStats.draws++;
        }
    });

    // Newest finished match first.
    teamStats.matches.sort((a, b) => b.id - a.id);
}

function addKnockoutCounts(stats, teamId, knockoutData) {
    if (knockoutData.round32Teams.has(teamId)) stats.last32++;
    if (knockoutData.round16Teams.has(teamId)) stats.last16++;
    if (knockoutData.quarterfinalists.has(teamId)) stats.quarterfinalists++;
    if (knockoutData.semifinalists.has(teamId)) stats.semifinalists++;
    if (knockoutData.finalists.has(teamId)) stats.finalists++;
    if (teamId === knockoutData.winner) stats.winner = 1;
    if (teamId === knockoutData.runnerUp) stats.runnerUp = 1;
    if (teamId === knockoutData.third) stats.third = 1;
    if (teamId === knockoutData.fourth) stats.fourth = 1;
}

function setTeamStage(teamStats, teamId, knockoutData) {
    const stageChecks = [
        [teamId === knockoutData.winner, "winner", 11, "Winner"],
        [teamId === knockoutData.runnerUp, "runnerUp", 10, "Runner-up"],
        [teamId === knockoutData.third, "third", 9, "3rd Place"],
        [teamId === knockoutData.fourth, "fourth", 8, "4th Place"],
        [knockoutData.finalists.has(teamId), "finalists", 7, "Final"],
        [knockoutData.semifinalists.has(teamId), "semifinalists", 6, "Semi-final"],
        [knockoutData.quarterfinalists.has(teamId), "quarterfinalists", 5, "Quarter-final"],
        [knockoutData.round16Teams.has(teamId), "last16", 4, "Last 16"],
        [knockoutData.round32Teams.has(teamId), "last32", 3, "Last 32"]
    ];

    const match = stageChecks.find(([condition]) => condition);

    if (!match) {
        teamStats.stageRank = 1;
        teamStats.stageLabel = "Group Stage";
        return;
    }

    const [, flag, stageRank, stageLabel] = match;
    teamStats[flag] = 1;
    teamStats.stageRank = stageRank;
    teamStats.stageLabel = stageLabel;
}

function chooseBestTeam(teamDetails) {
    return [...teamDetails].sort((a, b) => (
        b.stageRank - a.stageRank ||
        b.groupPoints - a.groupPoints ||
        b.groupGD - a.groupGD
    ))[0];
}

function calculateRankings({ teams, groups, games }) {
    const teamNameToId = buildTeamNameLookup(teams);
    const knockoutData = buildKnockoutData(games);

    const rankings = members.map(member => {
        const stats = createEmptyStats(member);

        member.teams.forEach(teamName => {
            const apiTeamName = teamAliases[teamName] || teamName;
            const teamId = teamNameToId[apiTeamName.toLowerCase()];

            if (!teamId) {
                console.warn(`Team not found: ${teamName}`);
                return;
            }

            const teamStats = createEmptyTeamStats(teamName);

            addGroupStats(stats, teamStats, groups, teamId);
            addMatchStats(stats, teamStats, games, teamId);
            addKnockoutCounts(stats, teamId, knockoutData);
            setTeamStage(teamStats, teamId, knockoutData);

            stats.teamDetails.push(teamStats);
        });

        stats.bestTeam = chooseBestTeam(stats.teamDetails);
        return stats;
    });

    return rankings.sort(sortRanking);
}

/* -----------------------------------------------------------------------
   Upcoming-match ribbon rendering
------------------------------------------------------------------------ */

function getMatchTeamName(match, side) {
    return match[`${side}_team_name_en`] ||
        match[`${side}_team_label`] ||
        match[`${side}_team_en`] ||
        match[`${side}_team_name`] ||
        match[`${side}_team`] ||
        "TBC";
}

function getUpcomingMatches(games, stadiumLookup = {}) {
    const now = new Date();

    return games
        .map(game => ({ ...game, matchDate: getMatchDate(game, stadiumLookup) }))
        .filter(game => !isFinished(game) && game.matchDate && game.matchDate > now)
        .sort((a, b) => a.matchDate - b.matchDate)
        .slice(0, 3);
}

function getRibbonMatch(position) {
    if (ribbonState.matches.length === 0) return null;

    const matchIndex = (
        ribbonState.startIndex + position + ribbonState.matches.length
    ) % ribbonState.matches.length;

    return ribbonState.matches[matchIndex];
}

function updateRibbonDisplay() {
    const positions = [
        { selector: '[data-ribbon-position="left"]', offset: 2 },
        { selector: '[data-ribbon-position="center"]', offset: 0 },
        { selector: '[data-ribbon-position="right"]', offset: 1 }
    ];

    positions.forEach(({ selector, offset }) => {
        const element = document.querySelector(selector);
        if (!element) return;

        const match = getRibbonMatch(offset);
        const timeElement = element.querySelector(".ribbon-match-time");
        const teamsElement = element.querySelector(".ribbon-match-teams");

        if (!match) {
            timeElement.textContent = "Fixtures TBC";
            teamsElement.textContent = "No upcoming matches available";
            return;
        }

        timeElement.textContent = formatMatchDateTime(match.matchDate);
        teamsElement.textContent = `${getMatchTeamName(match, "home")} vs ${getMatchTeamName(match, "away")}`;
    });
}

function rotateRibbon(direction) {
    if (ribbonState.matches.length < 2) return;

    ribbonState.startIndex = (
        ribbonState.startIndex + direction + ribbonState.matches.length
    ) % ribbonState.matches.length;

    updateRibbonDisplay();
}

function renderMatchRibbon(games, stadiums) {
    const stadiumLookup = buildStadiumLookup(stadiums);

    ribbonState.matches = getUpcomingMatches(games, stadiumLookup);
    ribbonState.startIndex = 0;
    updateRibbonDisplay();
}

function setupMatchRibbonControls() {
    const ribbon = document.getElementById("matchRibbon");
    const leftArrow = document.querySelector(".ribbon-arrow-left");
    const rightArrow = document.querySelector(".ribbon-arrow-right");

    leftArrow?.addEventListener("click", () => rotateRibbon(-1));
    rightArrow?.addEventListener("click", () => rotateRibbon(1));

    ribbon?.addEventListener("touchstart", event => {
        const touch = event.changedTouches[0];
        ribbonState.touchStartX = touch.clientX;
        ribbonState.touchStartY = touch.clientY;
    }, { passive: true });

    ribbon?.addEventListener("touchend", event => {
        const touch = event.changedTouches[0];
        const deltaX = touch.clientX - ribbonState.touchStartX;
        const deltaY = touch.clientY - ribbonState.touchStartY;

        if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
            rotateRibbon(deltaX > 0 ? -1 : 1);
        }
    }, { passive: true });
}

/* -----------------------------------------------------------------------
   Leaderboard rendering
------------------------------------------------------------------------ */

function getRankMedal(rank, rankingCount) {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    if (rank === rankingCount) return "💩";
    return "";
}

function renderTeamRows(team) {
    const hasMatches = team.matches.length > 0;
    const matchRows = hasMatches
        ? team.matches.map(match => `
            <tr>
                <td>${escapeHtml(match.stage.toUpperCase())}</td>
                <td>${escapeHtml(match.homeTeam)}</td>
                <td>${match.homeScore} - ${match.awayScore}</td>
                <td>${escapeHtml(match.awayTeam)}</td>
            </tr>
        `).join("")
        : '<tr><td colspan="4">No finished matches yet</td></tr>';

    return `
        <tr class="team-row">
            <td class="team-name-cell" data-label="Team">
                <button class="team-toggle" type="button" aria-expanded="false" ${hasMatches ? "" : "disabled"}>
                    <span>${escapeHtml(team.team)}</span>
                    <span class="chevron" aria-hidden="true">⌄</span>
                </button>
            </td>
            <td data-label="Won">${team.wins}</td>
            <td data-label="Drawn">${team.draws}</td>
            <td data-label="Lost">${team.losses}</td>
            <td data-label="Group Pts">${team.groupPoints}</td>
            <td data-label="Group GD">${team.groupGD}</td>
        </tr>
        <tr class="match-history-row" hidden>
            <td colspan="6">
                <div class="match-history-wrapper">
                    <table class="match-history">
                        <thead>
                            <tr>
                                <th scope="col">Stage</th>
                                <th scope="col">Home</th>
                                <th scope="col">Result</th>
                                <th scope="col">Away</th>
                            </tr>
                        </thead>
                        <tbody>${matchRows}</tbody>
                    </table>
                </div>
            </td>
        </tr>
    `;
}

function renderTable(rankings) {
    const tbody = document.getElementById("rankingBody");
    tbody.innerHTML = "";

    rankings.forEach((entry, index) => {
        const rank = index + 1;
        const medal = getRankMedal(rank, rankings.length);
        const bestTeamText = entry.bestTeam
            ? `${escapeHtml(entry.bestTeam.team)} (${escapeHtml(entry.bestTeam.stageLabel)})`
            : "-";

        const mainRow = document.createElement("tr");
        mainRow.className = `ranking-row rank-${rank} ${rank === rankings.length ? "rank-last" : ""}`;
        mainRow.innerHTML = `
            <td data-label="Rank">
                <span class="rank-badge">${medal} ${rank}</span>
            </td>
            <td data-label="Member" class="member">
                <button class="member-toggle" type="button" aria-expanded="false" aria-label="Show team details for ${escapeHtml(entry.name)}">
                    <span>${escapeHtml(entry.name)}</span>
                    <span class="chevron" aria-hidden="true">⌄</span>
                </button>
            </td>
            <td data-label="Best Team">${bestTeamText}</td>
            <td data-label="Group Points">${entry.groupPoints}</td>
        `;

        const detailRow = document.createElement("tr");
        detailRow.className = "detail-row";
        detailRow.hidden = true;
        detailRow.innerHTML = `
            <td colspan="4">
                <div class="details-wrapper">
                    <table class="participant-details">
                        <thead>
                            <tr>
                                <th scope="col">Team</th>
                                <th scope="col">Won</th>
                                <th scope="col">Drawn</th>
                                <th scope="col">Lost</th>
                                <th scope="col">Group Pts</th>
                                <th scope="col">Group GD</th>
                            </tr>
                        </thead>
                        <tbody>${(entry.teamDetails || []).map(renderTeamRows).join("")}</tbody>
                    </table>
                </div>
            </td>
        `;

        tbody.append(mainRow, detailRow);
    });

    tbody.onclick = handleTableClick;
}

function handleTableClick(event) {
    const memberButton = event.target.closest(".member-toggle");
    const teamButton = event.target.closest(".team-toggle");

    if (memberButton) {
        const detailRow = memberButton.closest("tr").nextElementSibling;
        const isExpanded = memberButton.getAttribute("aria-expanded") === "true";

        detailRow.hidden = isExpanded;
        memberButton.setAttribute("aria-expanded", String(!isExpanded));
        return;
    }

    if (teamButton && !teamButton.disabled) {
        const matchRow = teamButton.closest("tr").nextElementSibling;
        const isExpanded = teamButton.getAttribute("aria-expanded") === "true";

        matchRow.hidden = isExpanded;
        teamButton.setAttribute("aria-expanded", String(!isExpanded));
    }
}

/* -----------------------------------------------------------------------
   App lifecycle
------------------------------------------------------------------------ */

async function loadWorldCupData() {
    try {
        const worldCupData = await fetchWorldCupData();

        setDataStatus("Live World Cup data");
        renderMatchRibbon(worldCupData.games, worldCupData.stadiums);
        renderTable(calculateRankings(worldCupData));
    } catch (error) {
        console.error("Failed to load World Cup data:", error);

        document.getElementById("rankingBody").innerHTML = `
            <tr>
                <td colspan="4">Unable to load World Cup data.</td>
            </tr>
        `;
    }
}

setupMatchRibbonControls();
loadWorldCupData();
setInterval(loadWorldCupData, AUTO_REFRESH_MS);
