/*
=========================================================================
TEAM NAME ALIASES
=========================================================================
*/

const teamAliases = {
    "Morocc": "Morocco",
    "Bosnia": "Bosnia and Herzegovina",
    "Korea": "South Korea",
    "USA": "United States",
    "Congo": "Democratic Republic of the Congo",
};

/*
=========================================================================
SWEEPSTAKE MEMBERS
=========================================================================
*/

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

/*
=========================================================================
HELPERS
=========================================================================
*/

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

        wins: 0,
        draws: 0,
        losses: 0,
        overallGD: 0,

        teamDetails: []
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

function getWinner(match) {

    const home = Number(match.home_score);
    const away = Number(match.away_score);

    if (home > away) return String(match.home_team_id);
    if (away > home) return String(match.away_team_id);

    return null;
}

function getLoser(match) {

    const home = Number(match.home_score);
    const away = Number(match.away_score);

    if (home > away) return String(match.away_team_id);
    if (away > home) return String(match.home_team_id);

    return null;
}

/*
=========================================================================
TABLE RENDERING
=========================================================================
*/

function renderTable(rankings) {

    const tbody = document.getElementById("rankingBody");

    tbody.innerHTML = "";

    rankings.forEach((entry, index) => {

        /*
        ==========================================================
        MAIN ROW
        ==========================================================
        */

        const mainRow = document.createElement("tr");
        const medal =
            index === 0 ? "🥇" :
            index === 1 ? "🥈" :
            index === 2 ? "🥉" :
            "";

        mainRow.classList.add("ranking-row");
        mainRow.classList.add(`rank-${index + 1}`);

        mainRow.innerHTML = `
        <td data-label="Rank">
            <span class="rank-badge">
                ${medal} ${index + 1}
            </span>
        </td>

        <td data-label="Member" class="member">
        <button
            class="expand-btn"
            aria-expanded="false"
            aria-label="Show team details"
        >
            <span class="chevron">⌄</span>
        </button>
        ${entry.name}
        </td>

        <td data-label="Best Team">
        ${entry.bestTeam
            ? `${entry.bestTeam.team} (${entry.bestTeam.stageLabel})`
            : "-"}
        </td>

        <td data-label="Group Points">
        ${entry.groupPoints}
        </td>
        `;

        tbody.appendChild(mainRow);

        /*
        ==========================================================
        DETAIL ROW
        ==========================================================
        */

        const detailRow = document.createElement("tr");

        const teamRows = (entry.teamDetails || [])
            .map((team, teamIndex) => {

                const matchRows = team.matches
                    .map(match => `
                        <tr>
                            <td>${match.stage.toUpperCase()}</td>
                            <td>${match.homeTeam}</td>
                            <td>
                                ${match.homeScore}
                                -
                                ${match.awayScore}
                            </td>
                            <td>${match.awayTeam}</td>
                        </tr>
                    `)
                    .join("");

                return `

                    <tr class="team-row">

                        <td>

                            <button
                                type="button"
                                class="team-expand-btn"
                                aria-expanded="false"
                            >
                                +
                            </button>

                            ${team.team}

                        </td>

                        <td data-label="Team">${team.team}</td>
                        <td data-label="Won">${team.wins}</td>
                        <td data-label="Drawn">${team.draws}</td>
                        <td data-label="Lost">${team.losses}</td>
                        <td data-label="Group Pts">${team.groupPoints}</td>
                        <td data-label="Group GD">${team.groupGD}</td>

                    </tr>

                    <tr class="match-history-row" hidden>

                        <td colspan="7">

                            <table class="match-history">

                                <thead>
                                    <tr>
                                        <th>Stage</th>
                                        <th>Home</th>
                                        <th>Result</th>
                                        <th>Away</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    ${matchRows}
                                </tbody>

                            </table>

                        </td>

                    </tr>
                `;
            })
            .join("");

        detailRow.classList.add("detail-row");

        detailRow.hidden = true;

        detailRow.innerHTML = `
            <td colspan="4">

                <table class="participant-details">

                    <thead>
                        <tr>
                            <th>Team</th>
                            <th>Won</th>
                            <th>Drawn</th>
                            <th>Lost</th>
                            <th>Group Pts</th>
                            <th>Group GD</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${teamRows}
                    </tbody>

                </table>

            </td>
            `;

        tbody.appendChild(detailRow);

    });

    /*
    ==========================================================
    EXPAND / COLLAPSE
    ==========================================================
    */

    document
        .querySelectorAll(".expand-btn")
        .forEach(button => {

            button.addEventListener("click", () => {

                const detailRow =
                    button.closest("tr").nextElementSibling;

                const expanded = !detailRow.hidden;

                detailRow.hidden = expanded;

                button.textContent =
                    expanded ? "+" : "−";

                button.setAttribute(
                    "aria-expanded",
                    String(!expanded)
                );

            });

        });


    document
    .querySelectorAll(".team-expand-btn")
    .forEach(button => {

        button.addEventListener("click", () => {

            const matchRow =
                button.closest("tr")
                      .nextElementSibling;

            const expanded =
                !matchRow.hidden;

            matchRow.hidden =
                expanded;

            button.textContent =
                expanded ? "+" : "−";

            button.setAttribute(
                "aria-expanded",
                String(!expanded)
            );

        });

    });
}

/*
=========================================================================
WORLD CUP DATA
=========================================================================
*/
async function fetchWithCache(url, cacheKey) {

    try {

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                `${url} returned ${response.status}`
            );
        }

        const data = await response.json();

        localStorage.setItem(
            cacheKey,
            JSON.stringify(data)
        );

        return data;

    } catch (error) {

        console.warn(
            `Failed to fetch ${url}, using cache if available.`,
            error
        );

        const cached =
            localStorage.getItem(cacheKey);

        if (cached) {

            document.getElementById("dataStatus").textContent =
                "Showing cached World Cup data";

            return JSON.parse(cached);
        }

        throw error;
    }
}


async function fetchWithRetry(url, retries = 3) {

    for (let i = 0; i < retries; i++) {

        try {

            const response = await fetch(url);

            if (response.ok) {
                return response;
            }

        } catch (error) {

            console.warn(
                `Attempt ${i + 1} failed:`,
                url
            );

        }

        await new Promise(resolve =>
            setTimeout(resolve, 1000)
        );
    }

    throw new Error(`Failed: ${url}`);
}

async function loadWorldCupData() {

        try {

                const [
            teamsData,
            groupsData,
            gamesData
        ] = await Promise.all([

            fetchWithCache(
                "https://worldcup26.ir/get/teams",
                "wc2026_teams"
            ),

            fetchWithCache(
                "https://worldcup26.ir/get/groups",
                "wc2026_groups"
            ),

            fetchWithCache(
                "https://worldcup26.ir/get/games",
                "wc2026_games"
            )

        ]);

        document.getElementById("dataStatus").textContent =
            "Live World Cup data";

        const teams = teamsData.teams;
        const groups = groupsData.groups;
        const games = gamesData.games;

        /*
        ==========================================================
        TEAM LOOKUP
        ==========================================================
        */

        const teamNameToId = {};

        teams.forEach(team => {

            teamNameToId[
                team.name_en.toLowerCase()
            ] = String(team.id);

        });

        /*
        ==========================================================
        KNOCKOUT STAGES
        ==========================================================
        */

        const r32Matches =
            games.filter(g => g.type === "r32");

        const r16Matches =
            games.filter(g => g.type === "r16");

        const qfMatches =
            games.filter(g => g.type === "qf");

        const sfMatches =
            games.filter(g => g.type === "sf");

        const finalMatch =
            games.find(g => g.type === "final");

        const thirdMatch =
            games.find(g => g.type === "third");

        const round32Teams = new Set();
        const round16Teams = new Set();
        const quarterfinalists = new Set();
        const semifinalists = new Set();
        const finalists = new Set();

        r32Matches.forEach(match => {

            round32Teams.add(
                String(match.home_team_id)
            );

            round32Teams.add(
                String(match.away_team_id)
            );

        });

        r16Matches.forEach(match => {

            round16Teams.add(
                String(match.home_team_id)
            );

            round16Teams.add(
                String(match.away_team_id)
            );

        });

        qfMatches.forEach(match => {

            quarterfinalists.add(
                String(match.home_team_id)
            );

            quarterfinalists.add(
                String(match.away_team_id)
            );

        });

        sfMatches.forEach(match => {

            semifinalists.add(
                String(match.home_team_id)
            );

            semifinalists.add(
                String(match.away_team_id)
            );

        });

        if (finalMatch) {

            finalists.add(
                String(finalMatch.home_team_id)
            );

            finalists.add(
                String(finalMatch.away_team_id)
            );

        }

        /*
        ==========================================================
        FINAL POSITIONS
        ==========================================================
        */

        let winner = null;
        let runnerUp = null;
        let third = null;
        let fourth = null;

        if (finalMatch?.finished === "TRUE") {

            winner = getWinner(finalMatch);
            runnerUp = getLoser(finalMatch);

        }

        if (thirdMatch?.finished === "TRUE") {

            third = getWinner(thirdMatch);
            fourth = getLoser(thirdMatch);

        }

        /*
        ==========================================================
        MEMBER RANKINGS
        ==========================================================
        */

        const rankings = members.map(member => {

            const stats = createEmptyStats(member);

            member.teams.forEach(teamName => {

                const apiTeamName =
                    teamAliases[teamName] || teamName;

                const teamId =
                    teamNameToId[
                        apiTeamName.toLowerCase()
                    ];

                if (!teamId) {

                    console.warn(
                        `Team not found: ${teamName}`
                    );

                    return;
                }

                const teamStats = {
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

                /*
                ==================================================
                GROUP STAGE STATS
                ==================================================
                */

                groups.forEach(group => {

                    group.teams.forEach(groupTeam => {

                        if (
                            String(groupTeam.team_id)
                            === teamId
                        ) {

                            const pts = Number(groupTeam.pts || 0);
                            const gd = Number(groupTeam.gd || 0);

                            stats.groupPoints += pts;
                            stats.groupGD += gd;

                            teamStats.groupPoints = pts;
                            teamStats.groupGD = gd;

                        }

                    });

                });

                /*
                ==================================================
                MATCH STATS
                ==================================================
                */

                games.forEach(game => {

                    if (
                        game.finished !== "TRUE"
                    ) {
                        return;
                    }

                    const homeId =
                        String(game.home_team_id);

                    const awayId =
                        String(game.away_team_id);

                    const homeScore =
                        Number(game.home_score);

                    const awayScore =
                        Number(game.away_score);

                    if (
                        homeId !== teamId &&
                        awayId !== teamId
                    ) {
                        return;
                    }

                    teamStats.matches.push({
                        id: Number(game.id),
                        date: game.local_date,
                        stage: game.type,

                        homeTeam: game.home_team_name_en,
                        awayTeam: game.away_team_name_en,

                        homeScore: homeScore,
                        awayScore: awayScore
                    });

                    if (homeId === teamId) {

                        const gdChange = homeScore - awayScore;
                        stats.overallGD += gdChange;
                        teamStats.gd += gdChange;

                        if (
                            homeScore > awayScore
                        ) {

                            stats.wins++;
                            teamStats.wins++;

                        } else if (
                            homeScore < awayScore
                        ) {

                            stats.losses++;
                            teamStats.losses++;

                        } else {

                            stats.draws++;
                            teamStats.draws++;

                        }

                    } else {

                        const gdChange = awayScore - homeScore;
                        stats.overallGD += gdChange;
                        teamStats.gd += gdChange;

                        if (
                            awayScore > homeScore
                        ) {

                            stats.wins++;
                            teamStats.wins++;

                        } else if (
                            awayScore < homeScore
                        ) {

                            stats.losses++;
                            teamStats.losses++;

                        } else {

                            stats.draws++;
                            teamStats.draws++;

                        }

                    }

                });

                /*
                ==================================================
                KNOCKOUT STATS
                ==================================================
                */

                if (
                    round32Teams.has(teamId)
                ) {
                    stats.last32++;
                }

                if (
                    round16Teams.has(teamId)
                ) {
                    stats.last16++;
                }

                if (
                    quarterfinalists.has(teamId)
                ) {
                    stats.quarterfinalists++;
                }

                if (
                    semifinalists.has(teamId)
                ) {
                    stats.semifinalists++;
                }

                if (
                    finalists.has(teamId)
                ) {
                    stats.finalists++;
                }

                if (
                    teamId === winner
                ) {
                    stats.winner = 1;
                }

                if (
                    teamId === runnerUp
                ) {
                    stats.runnerUp = 1;
                }

                if (
                    teamId === third
                ) {
                    stats.third = 1;
                }

                if (
                    teamId === fourth
                ) {
                    stats.fourth = 1;
                }

                teamStats.matches.sort(
                    (a, b) => b.id - a.id
                );

                if (teamId === winner) {
                    teamStats.winner = 1;
                    teamStats.stageRank = 11;
                    teamStats.stageLabel = "Winner";
                }
                else if (teamId === runnerUp) {
                    teamStats.runnerUp = 1;
                    teamStats.stageRank = 10;
                    teamStats.stageLabel = "Runner-up";
                }
                else if (teamId === third) {
                    teamStats.third = 1;
                    teamStats.stageRank = 9;
                    teamStats.stageLabel = "3rd Place";
                }
                else if (teamId === fourth) {
                    teamStats.fourth = 1;
                    teamStats.stageRank = 8;
                    teamStats.stageLabel = "4th Place";
                }
                else if (finalists.has(teamId)) {
                    teamStats.finalists = 1;
                    teamStats.stageRank = 7;
                    teamStats.stageLabel = "Final";
                }
                else if (semifinalists.has(teamId)) {
                    teamStats.semifinalists = 1;
                    teamStats.stageRank = 6;
                    teamStats.stageLabel = "Semi-final";
                }
                else if (quarterfinalists.has(teamId)) {
                    teamStats.quarterfinalists = 1;
                    teamStats.stageRank = 5;
                    teamStats.stageLabel = "Quarter-final";
                }
                else if (round16Teams.has(teamId)) {
                    teamStats.last16 = 1;
                    teamStats.stageRank = 4;
                    teamStats.stageLabel = "Last 16";
                }
                else if (round32Teams.has(teamId)) {
                    teamStats.last32 = 1;
                    teamStats.stageRank = 3;
                    teamStats.stageLabel = "Last 32";
                }
                else {
                    teamStats.stageRank = 1;
                    teamStats.stageLabel = "Group Stage";
                }

                stats.teamDetails.push(teamStats);
            });

            stats.bestTeam = [...stats.teamDetails]
                .sort((a, b) => {

                    if (b.stageRank !== a.stageRank) {
                        return b.stageRank - a.stageRank;
                    }

                    if (b.groupPoints !== a.groupPoints) {
                        return b.groupPoints - a.groupPoints;
                    }

                    return b.groupGD - a.groupGD;

                })[0];

            return stats;

        });

        rankings.sort(sortRanking);

        renderTable(rankings);

    } catch (error) {

        console.error(
            "Failed to load World Cup data:",
            error
        );

        document.getElementById(
            "rankingBody"
        ).innerHTML = `
            <tr>
                <td colspan="13">
                    Unable to load World Cup data.
                </td>
            </tr>
        `;
    }

}

/*
=========================================================================
INITIAL LOAD
=========================================================================
*/

loadWorldCupData();

/*
=========================================================================
AUTO REFRESH EVERY 5 MINUTES
=========================================================================
*/

setInterval(loadWorldCupData, 300000);