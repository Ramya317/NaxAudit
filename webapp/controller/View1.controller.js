sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/SegmentedButtonItem",
    "sap/m/Menu",
    "sap/m/MenuItem",
    "sap/ui/core/ResizeHandler",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/ui/core/format/DateFormat",
    "sap/viz/ui5/format/ChartFormatter",
    "sap/viz/ui5/api/env/Format",
    "sap/viz/ui5/controls/VizTooltip",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/core/Item"
], function (
    Controller,
    SegmentedButtonItem,
    Menu,
    MenuItem,
    ResizeHandler,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    DateFormat,
    ChartFormatter,
    VizFormat,
    VizTooltip,
    ODataModel,
    Item

) {
    "use strict";
            // ============================================================
    // Small helpers kept as object methods
    // ============================================================
    var Helpers = {

        pick: function (o, aNames) {
            for (const sName of aNames) {
                const v = o[sName];
                if (v !== undefined && v !== null && v !== "") {
                    return v;
                }
            }
            return "";
        },

        newUserState: function (sStatus) {
            if (sStatus === "Active") {
                return "Success";
            }
            return sStatus === "Deleted" ? "Error" : "None";
        },

        licToNum: function (v) {
            const n = Number.parseFloat(
                String(v === undefined || v === null ? "" : v).replaceAll(",", "")
            );
            return Number.isNaN(n) ? 0 : n;
        },

        licFmtFue: function (v) {
            const n = Helpers.licToNum(v);
            if (Number.isInteger(n) || Math.abs(n) >= 100) {
                return Math.round(n).toLocaleString("en-US");
            }
            return n.toFixed(2);
        },

        licFmtInt: function (v) {
            return Math.round(Helpers.licToNum(v)).toLocaleString("en-US");
        },

        riskCountLabel: function (v) {
            const n = Helpers.licToNum(v);
            return n ? Math.round(n).toLocaleString("en-US") : "";
        },

        licMaxFue: function (aRows) {
            return (aRows || []).reduce(function (a, r) {
                return Math.max(a, r.fue);
            }, 0);
        },

        riskState: function (vState, sFallback) {
            const s = String(vState === undefined || vState === null ? "" : vState).trim().toLowerCase();
            if (["error", "e", "red", "r", "negative", "critical"].includes(s)) { return "Error"; }
            if (["warning", "w", "yellow", "y", "orange", "amber", "high", "medium"].includes(s)) { return "Warning"; }
            if (["success", "s", "green", "g", "positive", "good", "low"].includes(s)) { return "Success"; }
            if (["information", "info", "i", "blue", "b"].includes(s)) { return "Information"; }
            if (["none", "n"].includes(s)) { return "None"; }
            return sFallback;
        },

        riskColor: function (sState) {
            return { Error: "Error", Warning: "Critical", Success: "Good" }[sState] || "Neutral";
        },

        riskMaxValue: function (aRows, aKeys) {
            return (aRows || []).reduce(function (fMax, r) {
                return aKeys.reduce(function (f, k) {
                    return Math.max(f, r[k]);
                }, fMax);
            }, 0);
        }
    };

    var pick = Helpers.pick;
    var newUserState = Helpers.newUserState;
    var licToNum = Helpers.licToNum;
    var licFmtFue = Helpers.licFmtFue;
    var licFmtInt = Helpers.licFmtInt;
    var riskCountLabel = Helpers.riskCountLabel;
    var licMaxFue = Helpers.licMaxFue;
    var riskState = Helpers.riskState;
    var riskColor = Helpers.riskColor;
    var riskMaxValue = Helpers.riskMaxValue;

    // Rows of one section ordered by their "Seq" field
    function riskSorted(aRows) {
        return (aRows || []).slice().sort(function (a, b) {
            return licToNum(a.Seq) - licToNum(b.Seq);
        });
    }

    var RISK_LEVEL_STATE = {
        "critical": "Error",
        "very high": "Error",
        "high": "Warning",
        "medium": "Information",
        "low": "Success"
    };

    function riskLevelState(sLevel, sFallback) {
        var s = String(sLevel === undefined || sLevel === null ? "" : sLevel).trim().toLowerCase();
        return RISK_LEVEL_STATE[s] || sFallback || "None";
    }

    var RISK_LIFE_ICONS = {
        identify: "sap-icon://search",
        assess: "sap-icon://survey",
        treat: "sap-icon://goal",
        accept: "sap-icon://shield",
        retest: "sap-icon://synchronize",
        close: "sap-icon://complete"
    };

    function riskLifeRows(aRows) {
        return (aRows || []).map(function (o, i, a) {
            var sLabel = String(o.Label || "");
            var bLast = i === a.length - 1;
            return {
                label: sLabel,
                text: o.Text1 || "",
                icon: RISK_LIFE_ICONS[sLabel.toLowerCase()] || "sap-icon://circle-task-2",
                color: bLast ? "Positive" : "#0A6ED1",
                last: bLast
            };
        });
    }

    function riskLifeDefaults() {
        return riskLifeRows(["Identify", "Assess", "Treat", "Accept", "Retest", "Close"].map(function (s) {
            return { Label: s, Text1: "" };
        }));
    }

    function riskTileData(aRows) {
        var o = (aRows || [])[0] || {};
        var oOut = { lastRefresh: "" };
        [
            ["total", "TotalOpenRisks", "TotalState", "Information", "", false],
            ["critical", "CriticalRisks", "CriticalState", "Error", "critical", true],
            ["high", "HighRisks", "HighState", "Warning", "high", true],
            ["medium", "MediumRisks", "MediumState", "Information", "medium", true],
            ["low", "LowRisks", "LowState", "Success", "low", true],
            ["outside", "OutsideRiskAppetite", "OutsideState", "Error", "", true],
            ["accept", "RiskAcceptancesDue", "AcceptState", "Warning", "", true],
            ["overdue", "OverdueTreatments", "OverdueState", "Error", "", true]
        ].forEach(function (a) {
            var iVal = Math.round(licToNum(o[a[1]]));
            var sState = a[4] ? riskLevelState(a[4]) : riskState(o[a[2]], a[3]);
            if (a[5] && iVal === 0) {
                sState = "Success";
            }
            oOut[a[0]] = String(iVal);
            oOut[a[0] + "State"] = sState;
            oOut[a[0] + "Color"] = riskColor(sState);
        });
        return oOut;
    }

    var TABS = [
        { key: "overview", text: "Overview" },
        { key: "monitoring", text: "Control Monitoring" },
        { key: "risk", text: "Risk Assessment" },
        { key: "security", text: "SAP Security & SoD" },
        { key: "audit", text: "Audit Management" },
        { key: "compliance", text: "Compliance" },
        { key: "licenses", text: "SAP Licenses" },
        { key: "remediation", text: "Remediation" },
        { key: "inbox", text: "My Inbox" },
        { key: "reports", text: "Reports" }
    ];

    var TAB_PADDING = 48;
    var MORE_WIDTH = 90;

    var SOD_FILTERS = [
        { id: "sodSelCompany", path: "CompanyCode" },
        { id: "sodSelUserType", path: "UserType" }
    ];

    var ROLE_FILTERS = [
        { id: "sodSelUserStatus", path: "UserStatus" },
        { id: "sodSelUserType", path: "Ustyp" },
        { id: "sodSelCompany", path: "CompanyCode" }
    ];

    var NON_COUNT_FIELDS = new Set([
        "__metadata", "System", "UserStatus", "Ustyp",
        "UserType", "Usertype", "CompanyCode", "Comapnycode",
        "InclAssign", "DateFrom", "DateTo"
    ]);

    var ROLE_COUNT_FIELDS = [
        "RoleCount", "RolesCount", "TotalRoles",
        "AssignedRoleCount", "Count", "Roles"
    ];

    var HIGHRISK_FILTERS = [
        { id: "sodSelSystem", path: "System" },
        { id: "sodSelCompany", path: "CompanyCode" },
        { id: "sodSelUserType", path: "UserType" },
        { id: "sodSelUserStatus", path: "UserStatus" }
    ];

    var HIGHRISK_COUNT_FIELDS = [
        "HighRiskCount", "HighRiskAccess", "HighRiskUsers",
        "HighRisk", "TotalCount", "Count"
    ];

    var HIGHRISK_USERS_TOP = 5;

    // SoD Conflicts COUNT for the tile: ZAPI_NAX_AUDIT_SRV / SodConflictdataSet
    // GET /SodConflictdataSet/$count?$filter=Sysid eq '<System filter value>'
    // The System value (SHD) comes from the System select (sodSelSystem), not hardcoded.
    // CHANGED: the details table (fields / criticality mapping) now lives in
    //          SodConflictsDetails.controller.js, only the count settings stay here.
    var SODCONFLICT = {
        entitySet: "/SodConflictdataSet",

        filters: [
            { id: "sodSelSystem", path: "Sysid" }
        ]
    };

    var HRU_FIELDS = {
        userId: ["UserId", "UserID", "Bname", "User", "Uname"],
        name: ["UserName", "FullName", "Name", "NameText", "UserFullName"],
        access: ["CriticalAccess", "Access", "CriticalAuth", "Authorization", "Roles", "RoleName"],
        system: ["SystemName", "System", "Sysid"],
        risk: ["Risk", "RiskLevel", "RiskClass", "Severity", "RiskCategory"]
    };

    var NEWUSERS_COUNT_FIELDS = [
        "Usercount", "NewUsersCount", "NewUserCount",
        "NewUsers", "TotalCount", "Count"
    ];

    var ROLECHANGES_FILTERS = [
        { id: "sodSelCompany", path: "CompanyCode" }
    ];

    var ROLECHANGES_COUNT_FIELDS = [
        "RoleChangesCount", "RoleChangeCount",
        "RoleChanges", "ChangesCount", "TotalCount", "Count"
    ];

    var TERMINATED_FIELDS = [
        "DeletedUsers", "TerminatedUsers",
        "TerminatedNotDisabled", "TerminatedNotDisabledUsers",
        "TermUsers", "TerminatedCount"
    ];

    // Exceptions use the same sodModel service.
    var EXC_TOP = 5;

    // Field names match the real backend entity (ZAPI_NAX_AUDIT_SRV / ExeceptionidsSet)
    var EXC_FIELDS = {
        id: ["ExecutionId", "ExceptionId", "ExeceptionId", "ExceptionID", "ExeceptionID", "Exceptionid", "Execeptionid", "Id"],
        type: ["ExecutionType", "ExceptionType", "Type", "ExecType", "Category"],
        description: ["Description", "Descr", "ExceptionDesc", "Desc", "Text"],
        owner: ["OwnerText", "OwnerTeam", "Owner", "OwnerName", "Responsible"],
        due: ["DueDate", "Duedate", "Due", "DueOn"],
        // StatusText ("Open") must come BEFORE Status ("O")
        status: ["StatusText", "ExceptionStatus", "Stat", "Status"]
    };

    // Used only if the backend returns a one-letter status code
    var STATUS_CODES = {
        "O": "Open",
        "R": "In Review",
        "C": "Closed",
        "X": "Closed"
    };

    // CONTROL DOMAIN SCORECARD data (11 domains)
    // [no, domain, applicable, passed, failed, notTested, unavailable, compliance %, target %, status]
    // Totals: 316 applicable, 259 passed, 30 failed, 18 not tested, 9 unavailable
    var SCORECARD_ROWS = [
        [1, "SAP Security & Access", 45, 34, 8, 2, 1, 76, 90, "Below Target"],
        [2, "Change Management", 35, 27, 6, 1, 1, 77, 90, "Below Target"],
        [3, "IT General Controls", 40, 32, 6, 1, 1, 80, 90, "Below Target"],
        [4, "Segregation of Duties", 30, 26, 3, 1, 0, 87, 90, "Below Target"],
        [5, "Financial Controls (FI/CO)", 40, 36, 2, 1, 1, 90, 90, "On Track"],
        [6, "Procurement (MM)", 25, 22, 1, 1, 1, 88, 90, "Below Target"],
        [7, "Sales (SD)", 25, 23, 1, 1, 0, 92, 90, "On Track"],
        [8, "Production (PP)", 20, 18, 1, 1, 0, 90, 90, "On Track"],
        [9, "HR / Payroll (HCM)", 20, 16, 1, 2, 1, 80, 90, "Below Target"],
        [10, "Data & Interface", 18, 15, 1, 1, 1, 83, 90, "Below Target"],
        [11, "Backup & Recovery", 18, 10, 0, 6, 2, 56, 90, "Below Target"]
    ];

    function pickCount(o, aNames) {
        for (const sName of aNames) {
            if (o[sName] !== undefined) {
                return Number.parseInt(o[sName], 10) || 0;
            }
        }

        var sKey = Object.keys(o).find(function (k) {
            return !NON_COUNT_FIELDS.has(k) &&
                /^\d+$/.test(String(o[k]).trim());
        });

        return sKey ? (Number.parseInt(o[sKey], 10) || 0) : 0;
    }

    function dateFilters(oFrom, oTo) {
        var oFmt = DateFormat.getDateInstance({
            pattern: "dd.MM.yyyy"
        });

        return [
            new Filter("DateFrom", FilterOperator.EQ, oFmt.format(oFrom)),
            new Filter("DateTo", FilterOperator.EQ, oFmt.format(oTo))
        ];
    }

    function fmtDate(v) {
        if (v instanceof Date) {
            return DateFormat.getDateInstance({
                pattern: "dd MMM yyyy",
                UTC: true
            }).format(v);
        }
        return v || "";
    }

    function fmtStatus(sStatus) {
        var s = String(sStatus || "").trim();
        return STATUS_CODES[s.toUpperCase()] || s;
    }

    // ============================================================
    // Util - small helpers used across the controller
    // ============================================================
    var Util = {

        pick: pick,

        // "Total FUE Count" -> "totalfuecount"
        licNorm: function (s) {
            return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        },

        licNum: function (v) {
            var n = Number.parseFloat(v);
            return Number.isNaN(n) ? 0 : n;
        },

        // Default SoD date range: last 6 months up to today
        defaultSodRange: function () {
            var oTo = new Date();
            var oFrom = new Date(oTo.getFullYear(), oTo.getMonth() - 6, 1);
            return { from: oFrom, to: oTo };
        },

        // Risk text -> ObjectStatus state + sort weight (lower = shown first)
        riskInfo: function (sRisk) {
            var s = String(sRisk || "").trim().toLowerCase();

            if (s === "critical" || s === "very high") {
                return { state: "Error", w: 0 };
            }
            if (s === "high") {
                return { state: "Warning", w: 1 };
            }
            if (s === "medium") {
                return { state: "Warning", w: 2 };
            }
            if (s === "low") {
                return { state: "Success", w: 3 };
            }
            return { state: "None", w: 4 };
        },

        // Exception status text -> ObjectStatus state
        statusInfo: function (sStatus) {
            var s = String(sStatus || "").trim().toLowerCase();

            if (s === "open") {
                return "Information";
            }
            if (s === "in review" || s === "in treatment" || s === "in progress") {
                return "Warning";
            }
            if (s === "overdue") {
                return "Error";
            }
            if (s === "closed" || s === "completed") {
                return "Success";
            }
            return "None";
        },

        // Scorecard row (array) -> what the table binds to
        scorecardRow: function (a) {
            return {
                no: String(a[0]),
                domain: a[1],
                applicable: a[2],
                passed: a[3],
                failed: a[4],
                notTested: a[5],
                unavailable: a[6],
                compliance: a[7] + "%",
                target: "\u2265 " + a[8] + "%",
                status: a[9]
            };
        }
    };

    // ============================================================
    // RISK ASSESSMENT - service settings and field mapping
    //  Service : ZNAX_AUDIT_SRV  /  entity set RISKASSESSMENTTILESet
    //  Filters : Section + Period + User  (User "ALL" = all users)
    // ============================================================
    var RISK_SERVICE_URL = "/sap/opu/odata/SAP/ZNAX_AUDIT_SRV/";
    var RISK_ENTITY = "/RISKASSESSMENTTILESet";
    
        // SOC - Sitara - Risk Assessment Backend Filters
    
    

    // Risk Owner list. Check the entity set and field names in Gateway Client:
    // /sap/opu/odata/SAP/ZNAX_AUDIT_SRV/UserVHSet?$format=json
    var RISK_OWNER_ENTITY = "/UserVHSet";
    // "" = same ZNAX_AUDIT_SRV model; or a component model name, e.g. "userRoleModel"
    var RISK_OWNER_MODEL = "";
    var RISK_OWNER_FIELDS = {
        key: ["UserName", "Bname", "UserId", "UserID", "User", "Uname", "Key"],
        text: ["FullName", "NameText", "UserFullName", "Name", "Text", "Description"]
    };
    // EOC - Sitara - Risk Assessment Backend Filters
    // TILES, MODULE, TREND, DOMAIN, TREATMENT, TOP5, REGISTER, AI, LIFECYCLE
    var RISK_SECTIONS = 9;
    var RISK_TOP_ROWS = 5;     // rows shown in "Top 5 Priority Risks"
    var RISK_REG_ROWS = 5;     // rows shown in the Risk Register table
    var RISK_DOMAIN_ROWS = 5;  // bars shown in "Risk by Domain (Top 5)"

    // 12 clearly different colours -> no repeated colour for up to 12 modules
    var RISK_MODULE_COLORS = [
        "#0a6ed1", "#e9730c", "#2e7d32", "#8e24aa", "#00a7b5", "#d32030",
        "#f9a825", "#5d4037", "#e91e8c", "#607d8b", "#7cb342", "#3949ab"
    ];

    // TILES: only the fields the 8 KPI tiles need (Text3 = ~1100 risk ids is NOT requested)
    var RISK_TILE_SELECT = "TileKey,Section,Seq,Text1,TotalOpenRisks,TotalState,CriticalRisks,CriticalState," +
        "HighRisks,HighState,MediumRisks,MediumState,LowRisks,LowState,RiskAcceptancesDue,AcceptState," +
        "OverdueTreatments,OverdueState,OutsideRiskAppetite,OutsideState";

    // TOP5 section : which service field feeds which table column
    //   Text1 = description, Text2 = risk id, Text3 = domain, Num2 = residual score
    var RISK_TOP_MAP = {
        id: "Text2",
        title: "Text1",
        domain: "Text4",
        residual: "Text5",
        owner: "Text6",        // not returned by the service yet -> shows "-"
        due: "Text7"         // not returned by the service yet -> shows "-"
    };

    // REGISTER section : which service field feeds which table column
    //   Text1 = description, Text2 = risk id, Text3 = module, Text4 = domain, Text5 = level,
    //   Text6 = treatment, Text7 = conflicting t-codes, Num1 / Num2 = inherent / residual
    var RISK_REG_MAP = {
        id: "Text2",
        title: "Text1",
        module: "Text3",
        domain: "Text4",
        level: "Text5",
        status: "Text6",
        treatment: "Text8",
        tcodes: "Text7",
        inherent: "Num1",
        residual: "Num2",
        owner: "Text9",        // not returned by the service yet -> shows "-"
        due: "Text10"         // not returned by the service yet -> shows "-"
    };

    // TOP5 rows -> riskTopModel items
    function riskTopRows(aRows) {
        var m = RISK_TOP_MAP;

        return aRows.slice(0, RISK_TOP_ROWS).map(function (o, i) {
            var sId = String(pick(o, [m.id]));
            var sTitle = String(pick(o, [m.title]));
            var vResidual = pick(o, [m.residual]);
            // git log --author="Ramya" --oneline

            return {
                no: String(i + 1),
                risk: sId && sTitle ? sId + " \u2013 " + sTitle : (sId || sTitle),
                domain: pick(o, [m.domain]),
                residual: vResidual === "" ? "\u2013" : String(vResidual),
                state: riskState(o.State, "None"),
                owner: pick(o, [m.owner]) || "\u2013",
                due: pick(o, [m.due]) || "\u2013"
            };
        });
    }

    // REGISTER rows -> riskRegModel items
    function riskRegRows(aRows) {
        var m = RISK_REG_MAP;

        return aRows.slice(0, RISK_REG_ROWS).map(function (o) {
            var sLevel = String(pick(o, [m.level]));

            return {
                id: pick(o, [m.id]),
                title: pick(o, [m.title]),
                module: pick(o, [m.module]),
                domain: pick(o, [m.domain]),
                inherent: pick(o, [m.inherent]),
                residual: pick(o, [m.residual]),
                level: sLevel,
                levelState: riskLevelState(sLevel, riskState(o.State, "None")),
                status: pick(o, [m.status]) || "\u2013",
                treatment: pick(o, [m.treatment]) || "\u2013",
                tcodes: pick(o, [m.tcodes]),
                owner: pick(o, [m.owner]) || "\u2013",
                due: pick(o, [m.due]) || "\u2013"
            };
        });
    }

    // ============================================================
    // SAP LICENSES - data layer
    //  Service part : /License_FUESet rows mapped by licReadService()
    //  Static part  : LIC_HARDCODED (ODATA-PENDING until a service exists)
    //  licBuildData() merges both into the "licModel" JSON model.
    // ============================================================

    // Service "Name" values (normalised: lower case, a-z/0-9 only) -> internal key.
    var LIC_NAME_ALIASES = {
        totalUsers: ["totalusers"],
        activeUsers: ["activeusers"],
        totalFue: ["totalfuecount"],
        licensedFue: ["licensedfueentitled", "licensedfue"],
        utilization: ["fueutilization"],
        overuse: ["fueoveruse"],
        advanced: ["advanceuse", "advanceduse"],
        core: ["coreuse"],
        selfService: ["selfservice", "selfserviceuse"],
        unclassified: ["unclassifiedusers", "unclassified"]
    };

    // Chart colour palettes (the standard viz legend picks these up automatically).
    // Order = Advanced, Core, Self-Service, Other
    var LIC_TYPE_COLORS = ["#0a6ed1", "#4fc3f7", "#2e7d32", "#9aa5b1"];
    // Order = Compliant, Non-Compliant, Review Required
    var LIC_COMP_COLORS = ["#2e7d32", "#d32f2f", "#f9a825"];

    // Rows of the "FUE by Module" chart; the data-label formatter looks the text
    // "360 (30%)" up here so the % of total is shown at the end of every bar.
    var licModuleRows = [];

    // Licensed FUE value - the trend formatter hides the label of the (flat) licensed line.
    var licTrendLicensed = 0;



    // Share of the live Total FUE: licScale(1210, 360) = 360 ; licScale(3.47, 360) = 1.0325
    // (the hardcoded parts are stored as parts of a 1,210 FUE base, so they always
    //  stay in proportion to whatever the service returns)
    var LIC_MOCK_BASE = 1210;
    function licScale(fTotal, nMock) {
        return Math.round(fTotal * nMock / LIC_MOCK_BASE * 10000) / 10000;
    }

    function licModuleLabel(v) {
        var f = Number(v);
        var oRow = licModuleRows.find(function (m) {
            return Math.abs(m.fue - f) < 0.0001;
        });
        return oRow ? oRow.valueText : String(v);
    }

    function licTrendLabel(v) {
        var f = licToNum(v);
        if (licTrendLicensed && Math.abs(f - licTrendLicensed) < 0.0001) {
            return "";
        }
        return licFmtFue(f);
    }

    function licFueLabel(v) {
        return licFmtFue(v);
    }


    ChartFormatter.getInstance().registerCustomFormatter("licModuleFmt", licModuleLabel);
    ChartFormatter.getInstance().registerCustomFormatter("licTrendFmt", licTrendLabel);
    ChartFormatter.getInstance().registerCustomFormatter("licFueFmt", licFueLabel);
    ChartFormatter.getInstance().registerCustomFormatter("riskCntFmt", riskCountLabel);
    VizFormat.numericFormatter(ChartFormatter.getInstance());

    // Returns { totalUsers: {value, pct, found}, activeUsers: {...}, ... } - all numbers.
    function licReadService(aRows) {
        var mByName = {};
        (aRows || []).forEach(function (o) {
            mByName[Util.licNorm(o.Name)] = o;
        });

        var oOut = {};
        Object.keys(LIC_NAME_ALIASES).forEach(function (sKey) {
            var oRow = null;
            LIC_NAME_ALIASES[sKey].some(function (sAlias) {
                if (mByName[sAlias]) {
                    oRow = mByName[sAlias];
                    return true;
                }
                return false;
            });
            oOut[sKey] = {
                value: oRow ? licToNum(oRow.Value) : 0,
                pct: oRow ? licToNum(oRow.Percentage) : 0,
                found: !!oRow
            };
        });
        return oOut;
    }

    // =========================================================================
    // LIC_HARDCODED PART  (NOT in the service yet)
    //   "mock" values are parts of a 1,210 FUE base -> see licScale()
    // =========================================================================
    var LIC_HARDCODED = {

        // ODATA-PENDING: FUE Trend (last 6 months). The LAST point (Nov) is overridden
        //              with the real "Total FUE Count" from the service in licBuildData().
        trend: [
            { month: "Jun", mock: 1150 },
            { month: "Jul", mock: 1170 },
            { month: "Aug", mock: 1185 },
            { month: "Sep", mock: 1200 },
            { month: "Oct", mock: 1205 },
            { month: "Nov", mock: 1210 }
        ],

        // ODATA-PENDING: FUE by Module / Application (Top 5).
        module: [
            { module: "FI/CO", mock: 360 },
            { module: "MM", mock: 220 },
            { module: "SD", mock: 200 },
            { module: "PP", mock: 150 },
            { module: "QM", mock: 120 }
        ],

        // ODATA-PENDING: License Compliance Status (users).
        complianceNonCompliant: 16,
        complianceReviewRequired: 44,

        // ODATA-PENDING: FUE Reduction Opportunity.
        reduction: [
            { text: "Remove inactive users (\u226590 days)", short: "Inactive users", mock: 20 },
            { text: "Right-size (Advanced \u2192 Core)", short: "Right-size", mock: 40 },
            { text: "Deactivate duplicate / test users", short: "Duplicate / test", mock: 10 },
            { text: "Reclassify low-usage users", short: "Low-usage users", mock: 25 },
            { text: "Clean up leaver & inactive accounts", short: "Leaver cleanup", mock: 15 }
        ],

        // ODATA-PENDING: User Classification & Optimization Candidates (sample rows).
        candidatesTotal: 110,
        candidates: [
            { no: "1", userId: "U100234", name: "Rajesh Kumar", curType: "Advanced", newType: "Core", curFue: "1", newFue: "0.20", saving: "0.80", reason: "Low usage, no critical transactions", status: "Proposed", state: "Success" },
            { no: "2", userId: "U100587", name: "Anil Sharma", curType: "Core", newType: "Self-Service", curFue: "0.20", newFue: "0.03", saving: "0.17", reason: "Read-only / limited access", status: "Proposed", state: "Success" },
            { no: "3", userId: "U100776", name: "Meera Reddy", curType: "Advanced", newType: "Core", curFue: "1", newFue: "0.20", saving: "0.80", reason: "Rare transactions, periodic use", status: "Under Review", state: "Warning" },
            { no: "4", userId: "U100812", name: "Kiran Verma", curType: "Core", newType: "Self-Service", curFue: "0.20", newFue: "0.03", saving: "0.17", reason: "Self-service (ESS/MSS) usage only", status: "Proposed", state: "Success" },
            { no: "5", userId: "U100945", name: "Divya Nair", curType: "Advanced", newType: "Core", curFue: "1", newFue: "0.20", saving: "0.80", reason: "No high-privilege transactions", status: "Proposed", state: "Success" }
        ],

        // SAP standard FUE ratios (constants of the SAP FUE model, not backend data).
        ratio: { advanced: 1, core: 5, selfService: 30 }
    };

    // Builds the complete "licModel" JSON that the view binds to.
    function licBuildData(aServiceRows) {
        var s = licReadService(aServiceRows);
        var h = LIC_HARDCODED;

        // ---- KPI base values (service) ----------------------------------------
        var fTotalFue = s.totalFue.value;
        var fLicensed = s.licensedFue.value;
        var fUtil = s.utilization.pct || (fLicensed > 0 ? Math.round(fTotalFue * 100 / fLicensed) : 0);
        var iTotalUsers = Math.round(s.totalUsers.value);
        var iActiveUsers = Math.round(s.activeUsers.value);
        var iActivePct = s.activeUsers.pct ||
            (iTotalUsers > 0 ? Math.round(iActiveUsers * 100 / iTotalUsers) : 0);
        var fOveruse = s.overuse.value;
        var iOverusePct = s.overuse.pct ||
            (fLicensed > 0 ? Math.round(fOveruse * 100 / fLicensed) : 0);

        licTrendLicensed = fLicensed;

        // ---- Reduction (hardcoded, proportional to live Total FUE) ------------
        var aReduction = h.reduction.map(function (r) {
            return {
                text: r.text,
                short: r.short,
                fue: licScale(fTotalFue, r.mock)
            };
        });
        var fReduce = aReduction.reduce(function (a, r) { return a + r.fue; }, 0);
        var iReducePct = fTotalFue > 0 ? Math.round(fReduce * 100 / fTotalFue) : 0;

        // ---- Compliance (partly hardcoded) -----------------------------------
        var iNonComp = h.complianceNonCompliant;
        var iReview = h.complianceReviewRequired;
        var iComp = Math.max(iTotalUsers - iNonComp - iReview, 0);
        var iCompPct = iTotalUsers > 0 ? Math.round(iComp * 100 / iTotalUsers) : 0;

        // ---- FUE by user type -------------------------------------------------
        var fAdv = s.advanced.value;
        var fCore = s.core.value;
        var fSelf = s.selfService.value;
        var fOther = Math.max(fTotalFue - fAdv - fCore - fSelf, 0);

        function pctOf(oSvc, f) {
            if (oSvc?.found && oSvc.pct) {
                return Math.round(oSvc.pct);
            }
            return fTotalFue > 0 ? Math.round(f * 100 / fTotalFue) : 0;
        }

        var aTypes = [
            {
                title: "Advanced Use", short: "Advanced", icon: "sap-icon://user-edit", color: LIC_TYPE_COLORS[0],
                fue: fAdv, fueText: licFmtFue(fAdv), pct: pctOf(s.advanced, fAdv),
                usersText: licFmtInt(fAdv * h.ratio.advanced) + " Users",
                rule: "1 User = 1 FUE"
            },
            {
                title: "Core Use", short: "Core", icon: "sap-icon://employee", color: LIC_TYPE_COLORS[1],
                fue: fCore, fueText: licFmtFue(fCore), pct: pctOf(s.core, fCore),
                usersText: licFmtInt(fCore * h.ratio.core) + " Users",
                rule: "5 Users = 1 FUE"
            },
            {
                title: "Self-Service Use", short: "Self-Service", icon: "sap-icon://group", color: LIC_TYPE_COLORS[2],
                fue: fSelf, fueText: licFmtFue(fSelf), pct: pctOf(s.selfService, fSelf),
                usersText: licFmtInt(fSelf * h.ratio.selfService) + " Users",
                rule: "30 Users = 1 FUE"
            },
            {
                title: "Other / Unclassified", short: "Other", icon: "sap-icon://employee-lookup", color: LIC_TYPE_COLORS[3],
                fue: fOther, fueText: licFmtFue(fOther), pct: pctOf(null, fOther),
                usersText: "Review & Reclassify",
                rule: "Contract-dependent"
            }
        ];

        // ---- Trend: last point = live Total FUE; licensed line = live Licensed FUE ----
        var aTrend = h.trend.map(function (t, i) {
            var bLast = i === h.trend.length - 1;
            return {
                month: t.month,
                fue: bLast ? fTotalFue : licScale(fTotalFue, t.mock),
                licensed: fLicensed
            };
        });

        // ---- Module: % of total FUE ----
        var aModule = h.module.map(function (m) {
            var fFue = licScale(fTotalFue, m.mock);
            var iPct = fTotalFue > 0 ? Math.round(fFue * 100 / fTotalFue) : 0;
            return {
                module: m.module,
                fue: fFue,
                pct: iPct,
                valueText: licFmtFue(fFue) + " (" + iPct + "%)"
            };
        });

        // ---- Compliance: users per status (standard donut + legend) ----------------
        var aCompliance = [
            { status: "Compliant", users: iComp },
            { status: "Non-Compliant", users: iNonComp },
            { status: "Review Required", users: iReview }
        ];

        return {
            lastRefresh: "",

            kpi: {
                totalUsers: licFmtInt(iTotalUsers),
                activeUsers: licFmtInt(iActiveUsers),
                activePct: Math.round(iActivePct) + "%",
                totalFue: licFmtFue(fTotalFue),
                licensedFue: licFmtFue(fLicensed),
                utilization: String(Math.round(fUtil)),
                overuse: licFmtFue(fOveruse),
                overusePct: Math.round(iOverusePct) + "%",
                overuseColor: fOveruse > 0 ? "Error" : "Good",
                overuseIcon: fOveruse > 0 ? "Negative" : "Positive",
                utilColor: fUtil > 100 ? "Error" : "Good",
                utilIcon: fUtil > 100 ? "Negative" : "Positive",
                compliance: String(iCompPct),
                optimization: "-" + licFmtFue(fReduce),
                optimizationPct: "~" + iReducePct + "%"
            },

            types: aTypes,
            totalFueText: licFmtFue(fTotalFue),

            trend: aTrend,
            module: aModule,

            compliance: aCompliance,
            totalUsersText: licFmtInt(iTotalUsers),

            reduction: aReduction.map(function (r) {
                return {
                    text: r.text,
                    short: r.short,
                    fue: r.fue,
                    fueText: "-" + licFmtFue(r.fue)
                };
            }),
            reductionTotal: "-" + licFmtFue(fReduce) + " FUE (~" + iReducePct + "%)",

            candidates: h.candidates,
            candidatesTotal: h.candidatesTotal
        };
    }

    return Controller.extend("naxverity.controller.View1", {

        onInit: function () {

            // Control Monitoring date range
            var oRange = this.byId("dateRange");
            oRange.setDateValue(new Date(2026, 5, 1));
            oRange.setSecondDateValue(new Date(2026, 10, 30));

            // SAP Security & SoD date range
            var oDef = Util.defaultSodRange();
            var oSodRange = this.byId("sodDateRange");

            oSodRange.setDateValue(oDef.from);
            oSodRange.setSecondDateValue(oDef.to);

            this.byId("monitoringContent").setVisible(false);
            this.byId("riskAssessmentContent").setVisible(false);
            this.byId("sodContent").setVisible(false);
            this.byId("auditContent").setVisible(false);
            this.byId("ReportsContent").setVisible(false);

            // Audit Management date range (01.10.2026 - 31.12.2026)
            var oAuditRange = this.byId("auditDateRange");
            oAuditRange.setDateValue(new Date(2026, 9, 1));
            oAuditRange.setSecondDateValue(new Date(2026, 11, 31));

            // SAP Licenses tab (hidden until selected; Q4 2026 default range)
            this.byId("licensesContent").setVisible(false);
            this._initLicenses();

            // CONTROL DOMAIN SCORECARD
            this.getView().setModel(new JSONModel({
                items: SCORECARD_ROWS.map(Util.scorecardRow)
            }), "scorecardModel");

            // MODULE COMPLIANCE
            this.getView().setModel(new JSONModel({
                items: [
                    { module: "FI/CO", compliance: "84%", target: "≥ 95%", status: "Below Target" },
                    { module: "MM", compliance: "78%", target: "≥ 90%", status: "Below Target" },
                    { module: "SD", compliance: "86%", target: "≥ 90%", status: "Below Target" },
                    { module: "PP", compliance: "81%", target: "≥ 90%", status: "Below Target" },
                    { module: "HCM", compliance: "76%", target: "≥ 90%", status: "Below Target" },
                    { module: "Basis/Security", compliance: "88%", target: "≥ 95%", status: "Below Target" }
                ]
            }), "moduleModel");

            // MONITORING & DATA HEALTH
            this.getView().setModel(new JSONModel({
                items: [
                    { component: "Security Audit Logs", status: "Warning", state: "Warning", affectedControls: "6 Controls", lastRun: "15 Nov, 08:10", recommendation: "Stabilize log ingestion →" },
                    { component: "SoD Rule Sync", status: "Healthy", state: "Success", affectedControls: "–", lastRun: "15 Nov, 09:00", recommendation: "No action required" },
                    { component: "Background Control Jobs", status: "Delayed", state: "Warning", affectedControls: "8 Controls", lastRun: "15 Nov, 06:30", recommendation: "Restart & fix schedule →" },
                    { component: "Identity Connector", status: "Optional", state: "None", affectedControls: "–", lastRun: "–", recommendation: "Not configured (VI scope)" },
                    { component: "Evidence Collector", status: "Healthy", state: "Success", affectedControls: "–", lastRun: "15 Nov, 09:20", recommendation: "Running normally" }
                ]
            }), "healthModel");

            // CONTROL EFFECTIVENESS TREND
            this.getView().setModel(new JSONModel({
                items: [
                    { month: "Jun", actual: 75, target: 90 },
                    { month: "Jul", actual: 76, target: 90 },
                    { month: "Aug", actual: 77, target: 90 },
                    { month: "Sep", actual: 77, target: 90 },
                    { month: "Oct", actual: 78, target: 90 },
                    { month: "Nov", actual: 78, target: 90 }
                ]
            }), "trendModel");

            // ASSURANCE CONFIDENCE OVERVIEW
            this.getView().setModel(new JSONModel({
                items: [
                    { status: "Validated", count: 259 },
                    { status: "Pending Review", count: 18 },
                    { status: "Stale (Overdue)", count: 12 },
                    { status: "Unavailable", count: 9 },
                    { status: "Not Applicable", count: 18 }
                ]
            }), "assuranceModel");

            // TOP CONTROL EXCEPTIONS
            this.getView().setModel(new JSONModel({
                items: [
                    { no: "1", id: "CR-001", control: "Revoke SAP_ALL from non-emergency users", module: "Security", owner: "SAP Security", due: "27 Oct 2026", priority: "Critical", state: "Error" },
                    { no: "2", id: "CR-003", control: "Disable terminated user and clean up dormant users", module: "Security", owner: "HR / SAP Sec", due: "27 Oct 2026", priority: "Critical", state: "Error" },
                    { no: "3", id: "FND-001", control: "Close unapproved production changes and attach evidence", module: "Change", owner: "Change Mgmt", due: "28 Oct 2026", priority: "High", state: "Warning" }
                ]
            }), "excModel");

            // AI RECOMMENDATIONS
            this.getView().setModel(new JSONModel({
                items: [
                    { no: "1", text: "Fix module compliance gaps (FI/CO, SD, PP, Basis)", owner: "IT / Module Leads", due: "30 Nov 2026", impact: "High", state: "Error" },
                    { no: "2", text: "Close 30 failed controls (8 Security, 6 Change, 6 ITGC, 10 Others)", owner: "GRC Team", due: "15 Dec 2026", impact: "High", state: "Error" },
                    { no: "3", text: "Resolve monitoring gaps – Security Logs & 8 jobs", owner: "IT Operations", due: "22 Nov 2026", impact: "Medium", state: "Warning" },
                    { no: "4", text: "Configure Identity Connector (or mark Not Applicable – VI)", owner: "IT / GRC", due: "15 Dec 2026", impact: "Medium", state: "Warning" },
                    { no: "5", text: "Improve control effectiveness from 78% to ≥ 90% (+12 pp)", owner: "QRC & IT", due: "Q1 2027", impact: "Medium", state: "Warning" }
                ]
            }), "aiModel");

            // SOD TILES MODEL
            this.getView().setModel(new JSONModel({
                totalUsers: 0,
                activeUsers: 0,
                activePct: "",
                dormantUsers: 0,
                dormantPct: "",
                terminatedUsers: 0,
                terminatedPct: "",
                roles: 0,
                sodConflicts: 0,
                highRiskAccess: 0,
                accessReviewsDue: 0
            }), "sodTilesModel");

            // HIGH RISK USERS MODEL
            this.getView().setModel(new JSONModel({
                items: []
            }), "sodHighRiskModel");

            // USER PROVISIONING MODEL
            this.getView().setModel(new JSONModel({
                newUsers: 0,
                roleChanges: 0,
                recertDue: 0,
                recertCompleted: 0
            }), "sodProvModel");

            // EXCEPTIONS MODEL (top 5 on the dashboard)
            this.getView().setModel(new JSONModel({
                items: [],
                total: 0
            }), "sodExcModel");

            // ALL EXCEPTIONS MODEL (used by the "View All Exceptions" dialog)
            this.getView().setModel(new JSONModel({
                items: [],
                total: 0
            }), "sodExcAllModel");


            this._setupCharts();
            this._setupRiskModels();
            this._setupRiskCharts();
            this._setupAuditModels();
            this._setupAuditCharts();

            // TAB SETTINGS
            this._sSelected = "overview";
            this._iCount = TABS.length;
            this._sSignature = "";

            this.getView().addEventDelegate({
                onAfterRendering: this._onViewRendered.bind(this)
            });
            // Report tab row three methods
            this._setReportCategoryData();
            this._setReportTrendData();
            this._setReportComplianceData();

            this._configureReportCategoryChart();
            this._configureReportTrendChart();
            this._configureReportComplianceChart();
            // Available Reports
            this._setReportsData();
        },

        onExit: function () {
            if (this._sResizeId) {
                ResizeHandler.deregister(this._sResizeId);
                this._sResizeId = null;
            }

            if (this._oMenu) {
                this._oMenu.destroy();
                this._oMenu = null;
            }
            // // SOC - Sitara - Risk Trend Tooltip Parameter
            // if (this._oRiskTrendTooltip) {
            //     this._oRiskTrendTooltip.destroy();
            //     this._oRiskTrendTooltip = null;
            // }
            // // EOC - Sitara - Risk Trend Tooltip Parameter

            clearTimeout(this._iLicHlTimer);
            clearTimeout(this._iLicHlStart);

            if (this._oRiskModel) {
                this._oRiskModel.destroy();
                this._oRiskModel = null;
            }
        },

        onFilterSearch: function () {
            // Future filter logic
        },

        onAuditSearch: function () {
            // Future Audit Management logic
        },

        // ============================================================
        // SAP SECURITY & SOD
        // ============================================================

        onSodSearch: function () {
            this._loadSodData();
        },

        // Total / Active / Dormant / Terminated tile -> View2
        onUserTilePress: function (oEvent) {
            var sId = oEvent.getSource().getId();
            var sType = "total";

            if (/sodTileActive$/.test(sId)) {
                sType = "active";
            } else if (/sodTileDormant$/.test(sId)) {
                sType = "dormant";
            } else if (/sodTileTerminated$/.test(sId)) {
                sType = "terminated";
            }

            this.getOwnerComponent().setModel(new JSONModel({
                company: this._sodVal("sodSelCompany"),
                userType: this._sodVal("sodSelUserType")
            }), "userNav");

            this.getOwnerComponent().getRouter().navTo("RouteView2", {
                type: sType
            });
        },

        _sodVal: function (sId) {
            var oControl = this.byId(sId);

            if (!oControl) {
                return "*";
            }

            var sKey = oControl.getSelectedKey();
            return sKey || "*";
        },

        _getUserDateFilters: function () {
            var oRange = this.byId("sodDateRange");
            var oFrom = oRange.getDateValue();
            var oTo = oRange.getSecondDateValue();

            if (!oFrom || !oTo) {
                return [];
            }

            return dateFilters(oFrom, oTo);
        },

        _getSodDateFilters: function () {
            var oRange = this.byId("sodDateRange");
            var oFrom = oRange.getDateValue();
            var oTo = oRange.getSecondDateValue();

            if (!oFrom || !oTo) {
                var oDef = Util.defaultSodRange();

                oFrom = oDef.from;
                oTo = oDef.to;

                oRange.setDateValue(oFrom);
                oRange.setSecondDateValue(oTo);
            }

            return dateFilters(oFrom, oTo);
        },

        _loadSodData: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel") ||
                this.getView().getModel("sodModel");

            var oBox = this.byId("sodKpiTiles");

            if (!oModel) {
                MessageToast.show("sodModel not found in manifest.json");
                console.error("sodModel is not available");
                return;
            }

            // Tab first-open load and the Go button both come through here
            this._bSodLoaded = true;

            var aOptDate = this._getUserDateFilters();
            var aDateFilters = this._getSodDateFilters();

            // Eight OData calls
            this._iSodBusy = 8;

            if (oBox) {
                oBox.setBusy(true);
            }

            this._readSod(oModel, oBox);
            this._readRoles(oModel, oBox, aDateFilters);
            this._readHighRisk(oModel, oBox);
            this._readHighRiskUsers(oModel, oBox);
            this._readNewUsers(oModel, oBox, aOptDate);
            this._readRoleChanges(oModel, oBox, aOptDate);
            this._readSodConflicts(oModel, oBox);

            // Important: pass the same OData model
            this._readExceptions(oBox, oModel);
        },

               // ===== SAP Security & SoD TAB : data load finished, update last refresh time - START =====
        _sodDone: function (oBox) {
            this._iSodBusy = Math.max((this._iSodBusy || 1) - 1, 0);

            if (this._iSodBusy === 0) {
                if (oBox) {
                    oBox.setBusy(false);
                }
                this._setSodRefreshTime();
            }
        },
        // ===== SAP Security & SoD TAB : data load finished, update last refresh time - END =====
                // ===== SAP Security & SoD TAB : Refresh button - START =====
        // Refresh button -> reloads only the SoD tab data
        onSodRefresh: function () {
            this._loadSodData();
        },

        // Shows the date and time of the latest refresh next to the button
        _setSodRefreshTime: function () {
            var sTime = DateFormat.getDateTimeInstance({
                pattern: "dd MMM yyyy, hh:mm a"
            }).format(new Date());

            this.byId("sodLastRefresh").setText("Last Refresh: " + sTime);
        },
        // ===== SAP Security & SoD TAB : Refresh button - END =====
        // TOTAL / ACTIVE / DORMANT / TERMINATED USERS
        _readSod: function (oModel, oBox) {
            var aFilters = SOD_FILTERS.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this));

            oModel.read("/UserDataSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];
                    var o = aRes.length ? aRes[0] : {};

                    console.log("UserDataSet response:", aRes);

                    var iTotal = Number.parseInt(o.TotalUsers, 10) || 0;
                    var iAct = Number.parseInt(o.ActiveUsers, 10) || 0;
                    var iDor = Number.parseInt(o.DormantUsers, 10) || 0;

                    var iTer = 0;

                    var sTerKey = TERMINATED_FIELDS.find(function (k) {
                        return o[k] !== undefined;
                    });

                    if (!sTerKey) {
                        sTerKey = Object.keys(o).find(function (k) {
                            return /termin/i.test(k);
                        });
                    }

                    if (sTerKey) {
                        iTer = Number.parseInt(o[sTerKey], 10) || 0;
                    }

                    var fnPct = function (n, vBackend) {
                        var f = Number.parseFloat(vBackend);

                        if (!Number.isNaN(f)) {
                            return Math.round(f) + "%";
                        }

                        return iTotal > 0 ?
                            Math.round(n * 100 / iTotal) + "%" : "";
                    };

                    // sodConflicts is NOT set here: it is loaded by _readSodConflicts
                    this.getView().getModel("sodTilesModel").setData({
                        totalUsers: iTotal,
                        activeUsers: iAct,
                        activePct: fnPct(iAct, o.ActiveUsersPercentage),
                        dormantUsers: iDor,
                        dormantPct: fnPct(iDor, o.DormantUsersPercentage),
                        terminatedUsers: iTer,
                        terminatedPct: fnPct(iTer, o.DeletedUsersPercentage),
                        accessReviewsDue: 0
                    }, true);

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("SoD read failed:", oErr);

                    MessageToast.show(
                        "Failed to load SoD data (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // ROLES
        _readRoles: function (oModel, oBox, aDateFilters) {
            var aFilters = ROLE_FILTERS.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this)).concat(aDateFilters);

            oModel.read("/ASSIGNEDROLECOUNTSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];
                    var o = aRes.length ? aRes[0] : {};

                    console.log("Roles response:", aRes);

                    var iRoles = 0;
                    var bFound = false;

                    for (const sField of ROLE_COUNT_FIELDS) {
                        if (o[sField] !== undefined) {
                            iRoles = Number.parseInt(o[sField], 10) || 0;
                            bFound = true;
                            break;
                        }
                    }

                    if (!bFound) {
                        Object.keys(o).some(function (sKey) {
                            if (NON_COUNT_FIELDS.has(sKey)) {
                                return false;
                            }

                            if (/^\d+$/.test(String(o[sKey]).trim())) {
                                iRoles = Number.parseInt(o[sKey], 10) || 0;
                                console.log("Roles count field:", sKey);
                                return true;
                            }

                            return false;
                        });
                    }

                    this.getView().getModel("sodTilesModel")
                        .setProperty("/roles", iRoles);

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("Roles read failed:", oErr);

                    MessageToast.show(
                        "Failed to load Roles (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // SOD CONFLICTS (COUNT)
        // GET /SodConflictdataSet/$count?$filter=Sysid eq '<System>'
        _readSodConflicts: function (oModel, oBox) {
            var aFilters = SODCONFLICT.filters.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this));

            oModel.read(SODCONFLICT.entitySet + "/$count", {
                filters: aFilters,

                success: function (oData, oResponse) {
                    this._sodDone(oBox);

                    // $count returns plain text, e.g. "12"
                    var vCount = (oResponse && oResponse.body !== undefined)
                        ? oResponse.body
                        : oData;

                    console.log("SodConflicts $count:", vCount);

                    this.getView().getModel("sodTilesModel")
                        .setProperty(
                            "/sodConflicts",
                            parseInt(vCount, 10) || 0
                        );

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("SodConflicts read failed:", oErr);

                    MessageToast.show(
                        "Failed to load SoD Conflicts (HTTP " +
                        ((oErr && oErr.statusCode) || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // ------------------------------------------------------------
        // SOD CONFLICTS DETAILS  (CHANGED)
        // "SoD Conflicts" tile -> separate page SodConflictsDetails
        // (view: SodConflictsDetails.view.xml, controller: SodConflictsDetails.controller.js,
        //  route: RouteSodConflictsDetails). The details service call
        //  GET /SodConflictdataSet?$filter=Sysid eq '<System>' is done in that controller.
        //  The selected System is passed through the "conflictsNav" model.
        // ------------------------------------------------------------
        onConflictsPress: function () {

            this.getOwnerComponent().setModel(new JSONModel({
                System: this._sodVal("sodSelSystem")
            }), "conflictsNav");

            this.getOwnerComponent().getRouter().navTo("RouteSodConflictsDetails");
        },

        onRolesPress: function () {
            this.getOwnerComponent().setModel(new JSONModel({
                Ustyp: this._sodVal("sodSelUserType"),
                CompanyCode: this._sodVal("sodSelCompany"),
                UserStatus: this._sodVal("sodSelUserStatus")
            }), "rolesNav");

            this.getOwnerComponent().getRouter().navTo("RouteSodRolesDetails");
        },
                // Top 5 High-Risk User ID click -> View3
        onHighRiskUserPress: function (oEvent) {
            var oUser = oEvent.getSource()
                .getBindingContext("sodHighRiskModel")
                .getObject();

            this.getOwnerComponent().getRouter().navTo("RouteView3", {
                system: encodeURIComponent(oUser.system || this._sodVal("sodSelSystem")),
                userId: encodeURIComponent(oUser.userId)
            });
        },

        // HIGH RISK ACCESS COUNT
        _readHighRisk: function (oModel, oBox) {
            var aFilters = HIGHRISK_FILTERS.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this));

            oModel.read("/HighRiskAccessCountSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];
                    var o = aRes.length ? aRes[0] : {};

                    console.log("HighRisk response:", aRes);

                    var iHigh = 0;

                    for (const sField of HIGHRISK_COUNT_FIELDS) {
                        if (o[sField] !== undefined) {
                            iHigh = Number.parseInt(o[sField], 10) || 0;
                            break;
                        }
                    }

                    this.getView().getModel("sodTilesModel")
                        .setProperty("/highRiskAccess", iHigh);

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("HighRisk read failed:", oErr);

                    MessageToast.show(
                        "Failed to load High Risk Access (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // HIGH-RISK USERS TABLE
        _readHighRiskUsers: function (oModel, oBox) {
            var aFilters = HIGHRISK_FILTERS.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this));

            oModel.read("/HighRiskUsersSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];

                    console.log("HighRiskUsers response:", aRes);

                    var aRows = aRes.map(function (o) {
                        var sRisk = String(Util.pick(o, HRU_FIELDS.risk));
                        var oRisk = Util.riskInfo(sRisk);

                        return {
                            userId: Util.pick(o, HRU_FIELDS.userId),
                            name: Util.pick(o, HRU_FIELDS.name),
                            access: Util.pick(o, HRU_FIELDS.access),
                            system: Util.pick(o, HRU_FIELDS.system),
                            risk: sRisk,
                            state: oRisk.state,
                            _w: oRisk.w
                        };
                    });

                    aRows = aRows
                        .map(function (r, i) {
                            r._i = i;
                            return r;
                        })
                        .sort(function (a, b) {
                            return (a._w - b._w) || (a._i - b._i);
                        })
                        .slice(0, HIGHRISK_USERS_TOP)
                        .map(function (r, i) {
                            return {
                                no: String(i + 1),
                                userId: r.userId,
                                name: r.name,
                                access: r.access,
                                system: r.system,
                                risk: r.risk,
                                state: r.state
                            };
                        });

                    this.getView().getModel("sodHighRiskModel")
                        .setData({ items: aRows });

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("HighRiskUsers read failed:", oErr);

                    MessageToast.show(
                        "Failed to load High-Risk Users (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // NEW USERS (COUNT)
        _readNewUsers: function (oModel, oBox, aOptDate) {
            var aFilters = [
                new Filter(
                    "UserStatus",
                    FilterOperator.EQ,
                    this._sodVal("sodSelUserStatus")
                ),
                new Filter(
                    "Usertype",
                    FilterOperator.EQ,
                    this._sodVal("sodSelUserType")
                ),
                new Filter(
                    "Comapnycode",
                    FilterOperator.EQ,
                    this._sodVal("sodSelCompany")
                )
            ].concat(aOptDate);

            oModel.read("/NewUsersCountSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];
                    var o = aRes.length ? aRes[0] : {};

                    console.log("NewUsers response:", aRes);

                    this.getView().getModel("sodProvModel")
                        .setProperty(
                            "/newUsers",
                            pickCount(o, NEWUSERS_COUNT_FIELDS)
                        );

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("NewUsers read failed:", oErr);

                    MessageToast.show(
                        "Failed to load New Users (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // ROLE CHANGES
               // ROLE CHANGES (COUNT)
        // GET /RoleChangesDetailsSet/$count?$filter=CompanyCode eq '*' and InclAssign eq 'X'
        //     and DateFrom eq '01.12.2026' and DateTo eq '17.12.2026'
        _readRoleChanges: function (oModel, oBox, aOptDate) {
            var aFilters = ROLECHANGES_FILTERS.map(function (f) {
                return new Filter(
                    f.path,
                    FilterOperator.EQ,
                    this._sodVal(f.id)
                );
            }.bind(this));

            aFilters.push(
                new Filter("InclAssign", FilterOperator.EQ, "X")
            );

            aFilters = aFilters.concat(aOptDate);

            oModel.read("/RoleChangesDetailsSet/$count", {
                filters: aFilters,

                success: function (oData, oResponse) {
                    this._sodDone(oBox);

                    // $count returns plain text, e.g. "472"
                    var vCount = (oResponse && oResponse.body !== undefined)
                        ? oResponse.body
                        : oData;

                    console.log("RoleChangesDetailsSet $count:", vCount);

                    this.getView().getModel("sodProvModel")
                        .setProperty(
                            "/roleChanges",
                            parseInt(vCount, 10) || 0
                        );

                }.bind(this),

                error: function (oErr) {
                    this._sodDone(oBox);

                    console.error("RoleChanges read failed:", oErr);

                    MessageToast.show(
                        "Failed to load Role Changes (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        // ACCESS & SOD EXCEPTIONS
        _readExceptions: function (oBox, oModel) {

            console.log("Exception OData Model:", oModel);

            if (!oModel) {
                this._sodDone(oBox);
                MessageToast.show("OData Model not found");
                return;
            }

            oModel.read("/ExeceptionidsSet", {

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];

                    console.log("Exceptions Backend Response:", aRes);

                    var aRows = aRes.slice(0, EXC_TOP).map(function (o, i) {
                        var sStatus = fmtStatus(
                            Util.pick(o, EXC_FIELDS.status)
                        );

                        return {
                            no: String(i + 1),
                            id: Util.pick(o, EXC_FIELDS.id),
                            type: Util.pick(o, EXC_FIELDS.type),
                            description: Util.pick(o, EXC_FIELDS.description),
                            owner: Util.pick(o, EXC_FIELDS.owner),
                            due: fmtDate(Util.pick(o, EXC_FIELDS.due)),
                            status: sStatus,
                            state: Util.statusInfo(sStatus)
                        };
                    });

                    this.getView().getModel("sodExcModel").setData({
                        items: aRows,
                        total: aRes.length
                    });

                    console.log("Exception Table Data:", aRows);

                }.bind(this),

                error: function (oError) {
                    this._sodDone(oBox);

                    console.error("Exception OData Error:", oError);

                    MessageToast.show(
                        "Failed to load Exceptions (HTTP " +
                        (oError?.statusCode || "?") + ")"
                    );
                }.bind(this)

            });
        },

        // ------------------------------------------------------------
        // VIEW ALL EXCEPTIONS -> dialog (same pattern as the View3 "View All" dialogs)
        // The Dialog (id="excDialog") is defined in View1.view.xml <dependents>.
        // ------------------------------------------------------------
        onViewAllExceptions: function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oDialog = this.byId("excDialog");

            if (!oModel) {
                MessageToast.show("sodModel not found in manifest.json");
                return;
            }

            if (!oView.getModel("sodExcAllModel")) {
                oView.setModel(new JSONModel({ items: [], total: 0 }), "sodExcAllModel");
            }

            oDialog.open();
            oDialog.setBusy(true);

            oModel.read("/ExeceptionidsSet", {
                success: function (oData) {
                    var aRes = oData?.results || [];

                    var aRows = aRes.map(function (o, i) {
                        var sStatus = fmtStatus(Util.pick(o, EXC_FIELDS.status));

                        return {
                            no: String(i + 1),
                            id: Util.pick(o, EXC_FIELDS.id),
                            type: Util.pick(o, EXC_FIELDS.type),
                            description: Util.pick(o, EXC_FIELDS.description),
                            owner: Util.pick(o, EXC_FIELDS.owner),
                            due: fmtDate(Util.pick(o, EXC_FIELDS.due)),
                            status: sStatus,
                            state: Util.statusInfo(sStatus)
                        };
                    });

                    oView.getModel("sodExcAllModel").setData({
                        items: aRows,
                        total: aRows.length
                    });
                    oDialog.setBusy(false);
                },

                error: function (oErr) {
                    oDialog.setBusy(false);
                    MessageToast.show(
                        "Failed to load Exceptions (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }
            });
        },

        onCloseExcDialog: function () {
            this.byId("excDialog").close();
        },

        // ------------------------------------------------------------
        // NEW USERS DETAILS (navigate from "New User Requests" row)
        // ------------------------------------------------------------
        onNewUsersPress: function () {
            this._getSodDateFilters();
            var oRange = this.byId("sodDateRange");
            var oFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy" });
            this.getOwnerComponent().setModel(new JSONModel({
                System: this._sodVal("sodSelSystem"),
                CompanyCode: this._sodVal("sodSelCompany"),
                Usertype: this._sodVal("sodSelUserType"),
                Userstatus: this._sodVal("sodSelUserStatus"),
                DateFrom: oFmt.format(oRange.getDateValue()),
                DateTo: oFmt.format(oRange.getSecondDateValue())
            }), "newUsersNav");
            this.getOwnerComponent().getRouter().navTo("RouteNewUsers");
        },
                // ===== SAP Security & SoD TAB : Role Changes -> SodRoleChangeDetailSet page - START =====
        onRoleChangesPress: function () {
            this._getSodDateFilters();

            var oRange = this.byId("sodDateRange");
            var oFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy" });

            // same filters as RoleChangesDetailsSet/$count
            this.getOwnerComponent().setModel(new JSONModel({
                CompanyCode: this._sodVal("sodSelCompany"),
                InclAssign: "X",
                DateFrom: oFmt.format(oRange.getDateValue()),
                DateTo: oFmt.format(oRange.getSecondDateValue())
            }), "roleChangesNav");

            this.getOwnerComponent().getRouter().navTo("RouteSodRoleChangeDetailSet");
        },
        // ===== SAP Security & SoD TAB : Role Changes -> SodRoleChangeDetailSet page - END =====

        // ============================================================
        // RISK ASSESSMENT
        // ============================================================

        // Risk models start EMPTY; _loadRisk() fills them from the OData service.
        _setupRiskModels: function () {
            var oView = this.getView();

            oView.setModel(new JSONModel(riskTileData([])), "riskTilesModel");
            oView.setModel(new JSONModel({ items: [] }), "riskModuleModel");
            oView.setModel(new JSONModel({ items: [] }), "riskTrendModel");
            oView.setModel(new JSONModel({ items: [] }), "riskDomainModel");
            oView.setModel(new JSONModel({ items: [] }), "riskTreatModel");
            oView.setModel(new JSONModel({ items: [] }), "riskTopModel");
            oView.setModel(new JSONModel({ items: [], total: 0 }), "riskRegModel");
            oView.setModel(new JSONModel({ items: [] }), "riskAiModel");
            oView.setModel(new JSONModel({ items: riskLifeDefaults() }), "riskLifeModel");
        },

        _setupRiskCharts: function () {

            // Module donut: 12 different colours so no colour repeats; "0" labels hidden
            this.byId("riskModuleChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: RISK_MODULE_COLORS,
                    dataLabel: { visible: true, type: "value", formatString: "riskCntFmt", hideWhenOverlap: false,
                        style:
                         {
                            fontSize: "6px"
                        }
                     }
                }
            });

            // SOC - Sitara - Risk Trend Tooltip Parameter
            var oTrendChart = this.byId("riskTrendChart");

            oTrendChart.setVizProperties({
                title: { visible: false },
                legend: { visible: true, isScrollable: false },
                legendGroup: { layout: { position: "bottom" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#2e7d32"],
                    dataLabel: { visible: false, hideWhenOverlap: false, formatString: "riskCntFmt" }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } },
                tooltip: { visible: true }
            });

            // Connect the tooltip only after the chart is rendered (getVizUid is ready then)
            oTrendChart.addEventDelegate({
                onAfterRendering: function () {
                    var sVizUid = oTrendChart.getVizUid();
                    if (!sVizUid) {
                        return;
                    }
                    if (!this._oRiskTrendTooltip) {
                        this._oRiskTrendTooltip = new VizTooltip({});
                    }
                    this._oRiskTrendTooltip.connect(sVizUid);
                    this._oRiskTrendTooltip.setFormatString("#,##0");
                }.bind(this)
            });
            // EOC - Sitara - Risk Trend Tooltip Parameter


            this.byId("riskDomainChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    colorPalette: ["#0a6ed1"],
                    dataLabel: { visible: true,  position: "outside", formatString: "riskCntFmt" }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } }
            });

            // Treatment donut: legend at the bottom so "Closed (This Period)" is not cut off
            this.byId("riskTreatChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#f9a825", "#2e7d32", "#8e24aa", "#9aa5b1"],
                    dataLabel: { visible: true, type: "value", formatString: "riskCntFmt" }
                }
            });
        },

        // ------------------------------------------------------------
        // RISK ASSESSMENT - OData (ZNAX_AUDIT_SRV / RISKASSESSMENTTILESet)
        // ------------------------------------------------------------

        onRiskSearch: function () {
            this._loadRisk();
        },

        // ------------------------------------------------------------
        // RISK ASSESSMENT - Level 2 navigation (separate page)
        // Level 1 OData calls above/below are intentionally unchanged.
        // ------------------------------------------------------------
        _openRiskDetail: function (sTileKey, sItemKey, sTitle) {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("RouteRiskDetail", {
                "?query": {
                    tileKey: sTileKey,
                    itemKey: sItemKey || "",
                period: this._getRiskPeriod(),
                user: this._getRiskUser(),
                bukrs: this._getRiskBukrs(),
                domain: this._getRiskDomain(),
                module: this._getRiskModuleFilter(),
                    title: sTitle || "Risk Assessment Details"
                }
            });
        },

        onRiskTilePress: function (oEvent) {
            var sTileKey = oEvent.getSource().data("tileKey");
            var mTitles = {
                TOTAL: "Total Open Risks", CRITICAL: "Critical Risks", HIGH: "High Risks",
                MEDIUM: "Medium Risks", LOW: "Low Risks", OUTSIDE: "Outside Risk Appetite",
                ACCEPT: "Risk Acceptances Due", OVERDUE: "Overdue Treatments"
            };
            if (sTileKey) {
                this._openRiskDetail(sTileKey, "", mTitles[sTileKey]);
            }
        },

        _getRiskSelectedDatum: function (oEvent) {
            var aData = oEvent.getParameter("data") || [];
            return aData.length ? (aData[0].data || {}) : {};
        },

        onRiskModuleSelect: function (oEvent) {
            var oData = this._getRiskSelectedDatum(oEvent);
            var sModule = String(oData.Module || "").split(/\s{2,}/)[0].trim();
            if (sModule) { this._openRiskDetail("MODULE", sModule, "Risk by SAP Module - " + sModule); }
        },

             // SOC - Sitara - Risk Trend TREND / TREND_OUT Navigation
        onRiskTrendSelect: function (oEvent) {
            var oData = this._getRiskSelectedDatum(oEvent);
            var sMonth = oData.Month;

            console.log("Risk Trend selected datum:", oData);

            if (!sMonth) {
                return;
            }

            // Detect which line was clicked (Open Risks or Outside Risk Appetite)
            var bOutside = Object.keys(oData).some(function (sKey) {
                return /outside|appetite/i.test(sKey);
            });

            var sTileKey = bOutside ? "TREND_OUT" : "TREND";
            var sTitle = bOutside
                ? "Outside Risk Appetite - " + sMonth
                : "Open Risks - " + sMonth;

            this._openRiskDetail(sTileKey, String(sMonth), sTitle);
        },
        // EOC - Sitara - Risk Trend TREND / TREND_OUT Navigation
        onRiskDomainSelect: function (oEvent) {
            var sDomain = this._getRiskSelectedDatum(oEvent).Domain;
            if (sDomain) { this._openRiskDetail("DOMAIN", String(sDomain), "Risk by Domain - " + sDomain); }
        },

        onRiskTreatSelect: function (oEvent) {
            var sStatus = this._getRiskSelectedDatum(oEvent).Status;
            if (sStatus) { this._openRiskDetail("TREATMENT", String(sStatus), "Risk Treatment Status - " + sStatus); }
        },
        // SOC - Sitara - Risk Register View All Navigation
        onRiskRegisterPress: function () {
            var sTotal = this.getView().getModel("riskTilesModel").getProperty("/total");
            this._openRiskDetail("REGISTER", "", sTotal ? "Risk Register (" + sTotal + " Risks)" : "Risk Register");
        },
        // EOC - Sitara - Risk Register View All Navigation






        onRiskLifePress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("riskLifeModel");
           var sStep = oContext?.getProperty("label");
            if (sStep) { this._openRiskDetail("LIFECYCLE", String(sStep), "Risk Lifecycle - " + sStep); }
        },

        // "riskModel" from manifest.json if it exists, otherwise a private
        // OData model for ZNAX_AUDIT_SRV is created.
        _getRiskModel: function () {
            var oModel = this.getOwnerComponent().getModel("riskModel") ||
                this.getView().getModel("riskModel");

            if (!oModel) {
                if (!this._oRiskModel) {
                    this._oRiskModel = new ODataModel(RISK_SERVICE_URL, { useBatch: false });
                }
                oModel = this._oRiskModel;
            }

            return oModel;
        },

        // Period filter = text of the selected item, e.g. "Q4 2026"
            _getRiskPeriod: function () {
            var oSel = this.byId("riskSelPeriod");
            var sPeriod = oSel?.getSelectedKey();

            return sPeriod && sPeriod !== "all" ? sPeriod : "";
            },

        // User filter: "All" -> ALL, otherwise the selected key (SAP user id)
             _getRiskUser: function () {
                var sKey = this.byId("riskSelOwner")?.getSelectedKey();
                return sKey && sKey !== "all" && sKey !== "*" ? sKey : "";
            },
        // SOC - Sitara - Risk Assessment Bukrs Filter
        // Company Code filter: "All" / empty -> ALL, otherwise the selected key (e.g. 1000)
        _getRiskBukrs: function () {
            var sKey = this.byId("riskSelCompany")?.getSelectedKey();
            return sKey && sKey !== "all" && sKey !== "*" ? sKey : "";
        },
        // EOC - Sitara - Risk Assessment Bukrs Filter

                // SOC - Sitara - Risk Assessment Backend Filters
        _getRiskDomain: function () {
            var sKey = this.byId("riskSelDomain")?.getSelectedKey();
            return sKey && sKey !== "all" && sKey !== "*" ? sKey : "";
        },
        _getRiskModuleFilter: function () {
            var sKey = this.byId("riskSelProcess")?.getSelectedKey();
            return sKey && sKey !== "all" && sKey !== "*" ? sKey : "";
        },

        // Domain / Module filters for the service. Nothing is sent for "All",
        // so the default calls stay exactly as before.
        _getRiskExtraFilters: function () {
            var aFilters = [];

            var sDomain = this._getRiskDomain();
            var sModule = this._getRiskModuleFilter();

            if (sDomain) {
                aFilters.push(
                    new Filter("Domain", FilterOperator.EQ, sDomain)
                );
            }

            if (sModule) {
                aFilters.push(
                    new Filter("Module", FilterOperator.EQ, sModule)
                );
            }

            return aFilters;
        },

        // Replaces the items of a filter Select: "All" first, then the backend values
        _fillRiskSelect: function (sId, aItems) {
            var oSelect = this.byId(sId);

            if (!oSelect) {
                return;
            }

            var sOld = oSelect.getSelectedKey();

            oSelect.destroyItems();
            oSelect.addItem(new Item({ key: "all", text: "All" }));

            aItems.forEach(function (o) {
                oSelect.addItem(new Item({ key: o.key, text: o.text }));
            });

            var bKeep = sOld && aItems.some(function (o) {
                return o.key === sOld;
            });

            oSelect.setSelectedKey(bKeep ? sOld : "all");
        },

        // Risk Owner dropdown from the backend
        _loadRiskOwners: function (oModel) {
            var oOwnerModel = (RISK_OWNER_MODEL && this.getOwnerComponent().getModel(RISK_OWNER_MODEL)) || oModel;

            oOwnerModel.read(RISK_OWNER_ENTITY, {
                success: function (oData) {
                    var aRes = oData?.results || [];
                    var mSeen = {};
                    var aItems = [];

                    console.log("Risk owners response:", aRes);

                    aRes.forEach(function (o) {
                        var sKey = String(pick(o, RISK_OWNER_FIELDS.key));
                        var sText = String(pick(o, RISK_OWNER_FIELDS.text));

                        if (!sKey || mSeen[sKey]) {
                            return;
                        }

                        mSeen[sKey] = true;
                        aItems.push({
                            key: sKey,
                            text: sText && sText !== sKey ? sKey + " - " + sText : sKey
                        });
                    });

                    this._fillRiskSelect("riskSelOwner", aItems);
                }.bind(this),

                error: function (oErr) {
                    console.error("Risk owners read failed:", oErr);

                    MessageToast.show(
                        "Failed to load Risk Owners (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }
            });
        },

        // Fills Risk Owner, Process / Module and Risk Domain dropdowns (once, first open).
        // Module / Domain values = Label of the MODULE / DOMAIN sections.
        // These reads do not use _readRisk, so the busy counter is not touched.
        
        _loadRiskFilterLists: function () {
            var oModel = this._getRiskModel();
            var sPeriod = this._getRiskPeriod();

            this._loadRiskOwners(oModel);

            [
                {
                    section: "COMPANYCODE",
                    select: "riskSelCompany",
                    keyField: "Bukrs",
                    useContext: false
                },
                {
                    section: "PERIOD",
                    select: "riskSelPeriod",
                    keyField: "Label",
                    useContext: false
                },
                {
                    section: "MODULE",
                    select: "riskSelProcess",
                    keyField: "Label",
                    useContext: true
                },
                {
                    section: "DOMAIN",
                    select: "riskSelDomain",
                    keyField: "Label",
                    useContext: true
                }
            ].forEach(function (oCfg) {
                var aFilters = [
                    new Filter("Section", FilterOperator.EQ, oCfg.section)
                ];

                if (oCfg.useContext) {
                    var sUser = this._getRiskUser();
                    var sBukrs = this._getRiskBukrs();

                    if (sPeriod) {
                        aFilters.push(
                            new Filter("Period", FilterOperator.EQ, sPeriod)
                        );
                    }

                    if (sUser) {
                        aFilters.push(
                            new Filter("User", FilterOperator.EQ, sUser)
                        );
                    }

                    if (sBukrs) {
                        aFilters.push(
                            new Filter("Bukrs", FilterOperator.EQ, sBukrs)
                        );
                    }
                }

                oModel.read(RISK_ENTITY, {
                    filters: aFilters,

                    success: function (oData) {
                        var mSeen = {};
                        var aItems = [];

                        riskSorted(oData?.results)
                            .filter(function (o) {
                                return o.Section === oCfg.section;
                            })
                            .forEach(function (o) {
                            var sKey = String(
                                o[oCfg.keyField] || ""
                            ).trim();

                            var sText = String(
                                o.Label || o.Bukrs || ""
                            ).trim();

                            if (sKey && !mSeen[sKey]) {
                                mSeen[sKey] = true;

                                aItems.push({
                                    key: sKey,
                                    text: sText || sKey
                                });
                            }
                        });

                        this._fillRiskSelect(oCfg.select, aItems);
                    }.bind(this),

                    error: function (oErr) {
                        console.error(
                            "Risk " + oCfg.section + " list read failed:",
                            oErr
                        );
                    }
                });
            }.bind(this));
        },

        // EOC - Sitara - Risk Assessment Backend Filters
        _riskDone: function () {
            this._iRiskBusy = Math.max((this._iRiskBusy || 1) - 1, 0);

            if (this._iRiskBusy === 0) {
                this.byId("riskAssessmentContent")?.setBusy(false);
            }
        },

        // One call per section; fnApply receives the rows sorted by Seq.
        // mParams (optional) = extra URL parameters, e.g. { "$select": "..." }
        _readRisk: function (oModel, sSection, sPeriod, sUser, fnApply, mParams) {
            oModel.read(RISK_ENTITY, {
                            filters: [
                                new Filter("Section", FilterOperator.EQ, sSection)
                            ].concat(
                                sPeriod
                                    ? [new Filter("Period", FilterOperator.EQ, sPeriod)]
                                    : [],
                                sUser
                                    ? [new Filter("User", FilterOperator.EQ, sUser)]
                                    : [],
                                this._getRiskBukrs()
                                    ? [new Filter("Bukrs", FilterOperator.EQ, this._getRiskBukrs())]
                                    : [],
                                this._getRiskExtraFilters()
                            ),
                                            urlParameters: mParams || {},

                success: function (oData) {
                    var aRows = riskSorted(oData?.results);

                    console.log("Risk " + sSection + " response:", aRows);

                    fnApply.call(this, aRows);
                    this._riskDone();
                }.bind(this),

                error: function (oErr) {
                    console.error("Risk " + sSection + " read failed:", oErr);

                    if (!this._bRiskErrShown) {
                        this._bRiskErrShown = true;
                        MessageToast.show(
                            "Failed to load Risk Assessment data (HTTP " +
                            (oErr?.statusCode || "?") + ")"
                        );
                    }

                    this._riskDone();
                }.bind(this)
            });
        },

        _loadRisk: function () {
            var oView = this.getView();
            var oModel = this._getRiskModel();
            var sPeriod = this._getRiskPeriod();
            var sUser = this._getRiskUser();

            this._bRiskLoaded = true;
            this._bRiskErrShown = false;
            this._iRiskBusy = RISK_SECTIONS;

            this.byId("riskAssessmentContent")?.setBusy(true);

            // 1. KPI tiles (Text3 with ~1100 risk ids is not requested)
            this._readRisk(oModel, "TILES", sPeriod, sUser, function (aRows) {
                var oTiles = riskTileData(aRows);

                // "Last Refresh" = time of the backend evaluation (TILES Text1, "yyyy-MM-dd HH:mm:ss")
                var sTs = pick((aRows || [])[0] || {}, ["Text1"]);
                var oTs = sTs ? new Date(String(sTs).replace(" ", "T")) : null;
                var oWhen = oTs && !Number.isNaN(oTs.getTime()) ? oTs : new Date();

                oTiles.lastRefresh = DateFormat.getDateTimeInstance({
                    pattern: "dd MMM yyyy, hh:mm a"
                }).format(oWhen);

                oView.getModel("riskTilesModel").setData(oTiles);
            }, { "$select": RISK_TILE_SELECT });

            // 2. Risk by SAP Module (donut) - biggest first
            this._readRisk(oModel, "MODULE", sPeriod, sUser, function (aRows) {
                var aMod = aRows.map(function (o) {
                    return { module: o.Label, count: licToNum(o.Num1) };
                }).sort(function (a, b) {
                    return b.count - a.count;
                });
                // % is calculated here from the counts (single source of truth, always matches the filters)
                var iSum = aMod.reduce(function (n, o) { return n + o.count; }, 0);
                aMod.forEach(function (o, i) {
                    o.pct = iSum ? (o.count * 100 / iSum) : 0;
                    o.pctText = o.pct.toFixed(1) + "%";
                    // legend text like the reference: "SD   199 (17.7%)"
                    o.label = o.module + "   " + o.count + " (" + o.pctText + ")";
                });
                oView.getModel("riskModuleModel").setData({ items: aMod, total: iSum });
            });

            // 3. Risk Trend (line)
            this._readRisk(oModel, "TREND", sPeriod, sUser, function (aRows) {
                var aItems = aRows.map(function (o) {
                    return { month: o.Label, open: licToNum(o.Num1), outside: licToNum(o.Num2) };
                });

                oView.getModel("riskTrendModel").setData({ items: aItems });
                this._updateRiskTrendAxis(aItems);
            });

            // 4. Risk by Domain (bar) - Top 5, biggest first
            this._readRisk(oModel, "DOMAIN", sPeriod, sUser, function (aRows) {
                oView.getModel("riskDomainModel").setData({
                    items: aRows.map(function (o) {
                        return { domain: o.Label, count: licToNum(o.Num1) };
                    }).sort(function (a, b) {
                        return b.count - a.count;
                    }).slice(0, RISK_DOMAIN_ROWS)
                });
            });

            // 5. Risk Treatment Status (donut)
            this._readRisk(oModel, "TREATMENT", sPeriod, sUser, function (aRows) {
                oView.getModel("riskTreatModel").setData({
                    items: aRows.map(function (o) {
                        return { status: o.Label, count: licToNum(o.Num1) };
                    })
                });
            });

            // 6. Top 5 Priority Risks
            this._readRisk(oModel, "TOP5", sPeriod, sUser, function (aRows) {
                oView.getModel("riskTopModel").setData({ items: riskTopRows(aRows) });
            });

            // 7. Risk Register (the service returns a limited number of rows;
            //    the title / footer total comes from the TILES "Total Open Risks")
            this._readRisk(oModel, "REGISTER", sPeriod, sUser, function (aRows) {
                oView.getModel("riskRegModel").setData({
                    items: riskRegRows(aRows),
                    total: aRows.length
                });
            });

            // 8. AI Risk Intelligence
            this._readRisk(oModel, "AI", sPeriod, sUser, function (aRows) {
                oView.getModel("riskAiModel").setData({
                    items: aRows.map(function (o) {
                        return {
                            seq: String(o.Seq === undefined || o.Seq === null ? "" : o.Seq),
                            text: pick(o, ["Text1"]),
// color: riskIconColor(riskState(o.State, "None"))
                            color: "#0A6ED1"
                        };
                    })
                });
            });

            // 9. Risk Lifecycle (step name + description)
            this._readRisk(oModel, "LIFECYCLE", sPeriod, sUser, function (aRows) {
                if (aRows.length) {
                    oView.getModel("riskLifeModel").setData({ items: riskLifeRows(aRows) });
                }
            });
        },

        // Head-room on the trend axis (replaces the old fixed 0-80 range)
        _updateRiskTrendAxis: function (aItems) {
            var fMax = riskMaxValue(aItems, ["open", "outside"]);

            this.byId("riskTrendChart")?.setVizProperties({
                valueAxis: {
                    scale: { fixedRange: true, minValue: 0, maxValue: Math.max(Math.ceil(fMax * 1.2), 10) }
                }
            });
        },

        // ============================================================
        // AUDIT MANAGEMENT
        // ============================================================

        _setupAuditModels: function () {

            this.getView().setModel(new JSONModel({
                items: [
                    { status: "Completed", count: 5 },
                    { status: "In Progress", count: 4 },
                    { status: "Planned", count: 3 }
                ]
            }), "auditStatusModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { severity: "Critical", count: 2 },
                    { severity: "High", count: 6 },
                    { severity: "Medium", count: 9 },
                    { severity: "Low", count: 7 }
                ]
            }), "auditSeverityModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { domain: "Access Management", count: 8 },
                    { domain: "Privileged Access", count: 5 },
                    { domain: "Change Management", count: 4 },
                    { domain: "IT Operations", count: 3 },
                    { domain: "Interface Controls", count: 2 },
                    { domain: "Backup & Recovery", count: 2 }
                ]
            }), "auditDomainModel");

            // AUDIT SCHEDULE (NEXT 30 DAYS)
            this.getView().setModel(new JSONModel({
                items: [
                    { id: "AUD-013", title: "User Access Review", start: "20 Nov 2026", status: "Planned", state: "Information" },
                    { id: "AUD-014", title: "ITGC Change Management", start: "24 Nov 2026", status: "Planned", state: "Information" },
                    { id: "AUD-015", title: "Privileged Access Audit", start: "28 Nov 2026", status: "Planned", state: "Information" }
                ]
            }), "auditScheduleModel");

            // REMEDIATION STATUS
            this.getView().setModel(new JSONModel({
                items: [
                    { status: "Closed", count: 10 },
                    { status: "In Progress", count: 7 },
                    { status: "In Review", count: 4 },
                    { status: "Overdue", count: 3 }
                ]
            }), "auditRemModel");

            // EVIDENCE COVERAGE
            this.getView().setModel(new JSONModel({
                items: [
                    { status: "Validated", count: 259 },
                    { status: "Pending Review", count: 18 },
                    { status: "Stale (Overdue)", count: 12 },
                    { status: "Unavailable", count: 9 },
                    { status: "Not Applicable", count: 18 }
                ]
            }), "auditEvidenceModel");

            // ITGC AUDIT REGISTER
            this.getView().setModel(new JSONModel({
                items: [
                    { no: "1", id: "AUD-008", title: "User Access Review", framework: "SOX / ICFR", scope: "FI, MM, SD", owner: "SAP Security", start: "01 Oct 2026", end: "10 Oct 2026", status: "Completed", state: "Success", findings: 4 },
                    { no: "2", id: "AUD-009", title: "Privileged Access Review", framework: "SOX / ICFR", scope: "Basis, Security", owner: "GRC Team", start: "06 Oct 2026", end: "15 Oct 2026", status: "Completed", state: "Success", findings: 2 },
                    { no: "3", id: "AUD-010", title: "Change Management Audit", framework: "SOX / ICFR", scope: "CTS, Transport", owner: "IT Operations", start: "10 Oct 2026", end: "20 Oct 2026", status: "In Progress", state: "Information", findings: 5 },
                    { no: "4", id: "AUD-011", title: "IT Operations Audit", framework: "SOX / ICFR", scope: "Basis, Job, Backup", owner: "Infrastructure", start: "15 Oct 2026", end: "25 Oct 2026", status: "In Progress", state: "Information", findings: 6 },
                    { no: "5", id: "AUD-012", title: "Interface Controls Review", framework: "SOX / ICFR", scope: "IDoc, API, EDI", owner: "IT Compliance", start: "20 Oct 2026", end: "30 Oct 2026", status: "Planned", state: "Information", findings: 3 }
                ]
            }), "auditRegModel");

            // TOP OPEN FINDINGS & ACTIONS
            this.getView().setModel(new JSONModel({
                items: [
                    { no: "1", id: "FN-1025", issue: "Privileged access not reviewed for critical roles", severity: "Critical", sevState: "Error", owner: "SAP Security", due: "27 Oct 2026", status: "Open", statusState: "Information" },
                    { no: "2", id: "FN-1038", issue: "Missing change approval for prod transport", severity: "High", sevState: "Warning", owner: "IT Operations", due: "29 Oct 2026", status: "Overdue", statusState: "Error" },
                    { no: "3", id: "FN-1041", issue: "Emergency access logs not reviewed", severity: "High", sevState: "Warning", owner: "GRC Team", due: "29 Oct 2026", status: "In Progress", statusState: "Information" },
                    { no: "4", id: "FN-1043", issue: "Failed backup evidence for production system", severity: "Medium", sevState: "Warning", owner: "Infrastructure", due: "30 Oct 2026", status: "In Review", statusState: "Information" },
                    { no: "5", id: "FN-1046", issue: "Interface monitoring gap (IDoc/API not tracked)", severity: "Medium", sevState: "Warning", owner: "Basis Team", due: "01 Nov 2026", status: "Open", statusState: "Information" }
                ]
            }), "auditTopModel");
        },

        _setupAuditCharts: function () {

            this.byId("auditStatusChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#2e7d32", "#0a6ed1", "#f9a825"],
                    dataLabel: { visible: true, type: "value", showTotal: true }
                }
            });

            this.byId("auditSeverityChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    dataLabel: { visible: true },
                    window: { start: "firstDataPoint", end: "lastDataPoint" },
                    dataPointStyle: {
                        rules: [
                            { dataContext: { Severity: "Critical" }, properties: { color: "#d32030" }, displayName: "Critical" },
                            { dataContext: { Severity: "High" }, properties: { color: "#e9730c" }, displayName: "High" },
                            { dataContext: { Severity: "Medium" }, properties: { color: "#6dce5a" }, displayName: "Medium" },
                            { dataContext: { Severity: "Low" }, properties: { color: "#0a6ed1" }, displayName: "Low" }
                        ]
                    }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } }
            });

            this.byId("auditDomainChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    colorPalette: ["#1e88e5"],
                    dataLabel: { visible: true },
                    window: { start: "firstDataPoint", end: "lastDataPoint" }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } }
            });

            this.byId("auditRemChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#2e7d32", "#0a6ed1", "#f9a825", "#d32030"],
                    dataLabel: { visible: true, type: "value", showTotal: true }
                }
            });

            this.byId("auditEvidenceChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#2e7d32", "#f9a825", "#ef6c00", "#8e24aa", "#9aa5b1"],
                    dataLabel: { visible: true, type: "value", showTotal: true }
                }
            });
        },

        // ============================================================
        // CONTROL MONITORING CHARTS
        // ============================================================

        _setupCharts: function () {

            this.byId("trendChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true, isScrollable: false },
                legendGroup: { layout: { position: "bottom" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#2e7d32"],
                    dataLabel: { visible: true, formatString: "#,##0" }
                },
                valueAxis: {
                    title: { visible: false },
                    scale: { fixedRange: true, minValue: 70, maxValue: 100 }
                },
                categoryAxis: { title: { visible: false } }
            });

            this.byId("assuranceChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#2e7d32", "#ef6c00", "#f9a825", "#298840", "#9aa5b1"],
                    dataLabel: { visible: true, type: "value" }
                }
            });
        },

        // ============================================================
        // SAP LICENSES
        //  Real data   : /License_FUESet through "sodModel"
        //  Static data : LIC_HARDCODED; both merged into "licModel" by licBuildData()
        // ============================================================

        _initLicenses: function () {
            // Licenses date range: Q4 2026 (01.10.2026 - 31.12.2026)
            var oRange = this.byId("licDateRange");
            oRange.setDateValue(new Date(2026, 9, 1));
            oRange.setSecondDateValue(new Date(2026, 11, 31));

            // Start with hardcoded data + zeros for the service part,
            // so cards/charts are never blank before the first read.
            var oInit = licBuildData([]);
            licModuleRows = oInit.module;

            this.getView().setModel(
                new JSONModel(oInit),
                "licModel"
            );

            this._setupLicCharts();
        },

        // Nax AI button: scroll to and highlight the "How to Reduce FUE Count" card
        onLicNaxAi: function () {
            var oCard = this.byId("licHowToContainer");
            if (!oCard) {
                return;
            }
            var oDom = oCard.getDomRef();
            oDom?.scrollIntoView({ behavior: "smooth", block: "center" });
            clearTimeout(this._iLicHlTimer);
            clearTimeout(this._iLicHlStart);
            oCard.removeStyleClass("licHighlight");
            // small delay so the animation restarts on repeated clicks
            this._iLicHlStart = setTimeout(function () {
                oCard.addStyleClass("licHighlight");
            }, 50);
            this._iLicHlTimer = setTimeout(function () {
                oCard.removeStyleClass("licHighlight");
            }, 4000);
        },

        onLicSearch: function () {
            this._loadLicenses();
        },

        _loadLicenses: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel") ||
                this.getView().getModel("sodModel");

            var oBox = this.byId("licKpiTiles");

            if (!oModel) {
                MessageToast.show("sodModel not found in manifest.json");
                console.error("sodModel is not available");
                return;
            }

            this._bLicLoaded = true;

            // Only CompCode is sent today:
            //   /License_FUESet?$filter=CompCode eq '*'&$format=json
            var aFilters = [
                new Filter(
                    "CompCode",
                    FilterOperator.EQ,
                    this._sodVal("licSelCompany")
                )
            ];

            if (oBox) {
                oBox.setBusy(true);
            }

            oModel.read("/License_FUESet", {
                filters: aFilters,

                success: function (oData) {
                    if (oBox) {
                        oBox.setBusy(false);
                    }

                    var aRes = oData?.results || [];

                    console.log("License_FUESet response:", aRes);

                    this._applyLicenseData(aRes);

                }.bind(this),

                error: function (oErr) {
                    if (oBox) {
                        oBox.setBusy(false);
                    }

                    console.error("License_FUESet read failed:", oErr);

                    MessageToast.show(
                        "Failed to load License data (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }
            });
        },

        _applyLicenseData: function (aServiceRows) {
            this._logUnmappedLicenseRows(aServiceRows);

            var oData = licBuildData(aServiceRows);

            licModuleRows = oData.module;

            oData.lastRefresh = DateFormat.getDateTimeInstance({
                pattern: "dd MMM yyyy, hh:mm a"
            }).format(new Date());

            this.getView().getModel("licModel").setData(oData);
            this._updateLicAxes(oData);
        },

        // Console hint: screen values with no matching service row, and service rows the screen ignores
        _logUnmappedLicenseRows: function (aServiceRows) {
            var oRead = licReadService(aServiceRows);
            var aKnown = new Set(Object.values(LIC_NAME_ALIASES).flat());

            var aMissing = Object.keys(oRead).filter(function (sKey) {
                return !oRead[sKey].found;
            });
            var aIgnored = aServiceRows.map(function (o) {
                return o.Name;
            }).filter(function (sName) {
                return !aKnown.has(Util.licNorm(sName));
            });

            if (aMissing.length || aIgnored.length) {
                console.warn("License_FUESet - not found in service:", aMissing,
                    "| service rows not used on screen:", aIgnored);
            }
        },

        _setupLicCharts: function () {

            // FUE by user type donut - STANDARD viz legend + total in the centre
            // (same settings as the Audit Management donuts)
            this.byId("licTypeChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: LIC_TYPE_COLORS,
                    dataLabel: { visible: true, type: "value", showTotal: true, formatString: "licFueFmt" }
                }
            });

            // FUE trend: FUE count line + flat licensed (entitled) line
            this.byId("licTrendChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true, isScrollable: false },
                legendGroup: { layout: { position: "bottom" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#2e7d32"],
                    dataLabel: { visible: true, formatString: "licTrendFmt" }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } }
            });

            // FUE by module: value + % of total at the end of every bar
            this.byId("licModuleChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    colorPalette: ["#0a6ed1"],
                    dataLabel: { visible: true, formatString: "licModuleFmt" },
                    gridline: { visible: false }
                },
                valueAxis: {
                    visible: false,
                    title: { visible: false }
                },
                categoryAxis: { title: { visible: false } },
                interaction: { selectability: { mode: "none" } }
            });

            // License compliance donut - STANDARD viz legend + total in the centre
            this.byId("licCompChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: LIC_COMP_COLORS,
                    dataLabel: { visible: true, type: "value", showTotal: true }
                }
            });

            // FUE reduction opportunity
            this.byId("licReduceChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    colorPalette: ["#2e7d32"],
                    dataLabel: { visible: true, formatString: "licFueFmt" },
                    gridline: { visible: false }
                },
                valueAxis: {
                    visible: false,
                    title: { visible: false }
                },
                categoryAxis: { title: { visible: false } },
                interaction: { selectability: { mode: "none" } }
            });

            // axis head-room depends on the data, so it is set from the model
            this._updateLicAxes(this.getView().getModel("licModel").getData());
        },

        // Head-room on the module / reduction axes keeps the data label outside the bar
        _updateLicAxes: function (oData) {
            var fMod = licMaxFue(oData?.module);
            var fRed = licMaxFue(oData?.reduction);
            var oMod = this.byId("licModuleChart");
            var oRed = this.byId("licReduceChart");

            if (oMod && fMod > 0) {
                oMod.setVizProperties({
                    valueAxis: { scale: { fixedRange: true, minValue: 0, maxValue: fMod * 1.7 } }
                });
            }

            if (oRed && fRed > 0) {
                oRed.setVizProperties({
                    valueAxis: { scale: { fixedRange: true, minValue: 0, maxValue: fRed * 1.3 } }
                });
            }
        },

        // ============================================================
        // RESPONSIVE TABS
        // ============================================================

        _onViewRendered: function () {
            if (this._sResizeId) {
                return;
            }

            var oHost = this.byId("_VBox");

            this._sResizeId = ResizeHandler.register(
                oHost,
                function () {
                    this._sSignature = "";
                    this._layoutTabs();
                }.bind(this)
            );

            this._layoutTabs();
        },

        _getTab: function (sKey) {
            return TABS.find(function (t) {
                return t.key === sKey;
            });
        },

        _measure: function (sText) {
            if (!this._oCtx) {
                this._oCtx = document.createElement("canvas").getContext("2d");
            }

            this._oCtx.font = "bold 14px '72', Arial, sans-serif";

            return Math.ceil(
                this._oCtx.measureText(sText).width
            ) + TAB_PADDING;
        },

        _getVisibleKeys: function () {
            var aKeys = TABS.map(function (t) {
                return t.key;
            });

            var iCount = this._iCount;
            var iSel = aKeys.indexOf(this._sSelected);

            if (iCount >= aKeys.length || iSel < iCount) {
                return aKeys.slice(0, iCount);
            }

            return aKeys.slice(0, iCount - 1).concat(this._sSelected);
        },

        _layoutTabs: function () {
            var oHost = this.byId("_VBox").getDomRef();

            if (!oHost) {
                return;
            }

            var iAvail = oHost.clientWidth;

            var aWidths = TABS.map(function (t) {
                return this._measure(t.text);
            }.bind(this));

            var iTotal = aWidths.reduce(function (a, b) {
                return a + b;
            }, 0);

            var iCount = TABS.length;

            if (iTotal > iAvail) {
                iCount = 0;

                var iSum = 0;

                for (const iWidth of aWidths) {
                    if (iSum + iWidth > iAvail - MORE_WIDTH) {
                        break;
                    }

                    iSum += iWidth;
                    iCount++;
                }

                iCount = Math.max(iCount, 2);
            }

            this._iCount = iCount;
            this._iAvail = iAvail;

            this._buildTabs();
        },

        _buildTabs: function () {
            var aVisible = this._getVisibleKeys();
            var bMore = aVisible.length < TABS.length;

            var sSignature =
                aVisible.join("|") +
                "#" + this._sSelected +
                "#" + this._iAvail;

            if (sSignature === this._sSignature) {
                return;
            }

            this._sSignature = sSignature;

            var iAvailForTabs = this._iAvail -
                (bMore ? MORE_WIDTH : 0);

            var aNatural = aVisible.map(function (k) {
                return this._measure(this._getTab(k).text);
            }.bind(this));

            var iNaturalSum = aNatural.reduce(function (a, b) {
                return a + b;
            }, 0);

            var fScale = iNaturalSum > 0 ?
                iAvailForTabs / iNaturalSum : 1;

            var oSeg = this.byId("mainNavigation");

            oSeg.destroyItems();

            aVisible.forEach(function (sKey, i) {
                var oTab = this._getTab(sKey);

                oSeg.addItem(new SegmentedButtonItem({
                    key: oTab.key,
                    text: oTab.text,
                    tooltip: oTab.text,
                    width: Math.floor(aNatural[i] * fScale) + "px"
                }));
            }.bind(this));

            oSeg.setSelectedKey(this._sSelected);

            this.byId("moreButton").setVisible(bMore);
        },

        onTabChange: function (oEvent) {
            this._selectTab(
                oEvent.getParameter("item").getKey()
            );
        },

        _show: function (sId, bVisible) {
            var oCtrl = this.byId(sId);

            if (oCtrl) {
                oCtrl.setVisible(bVisible);
            }
        },

        _selectTab: function (sKey) {
            this._sSelected = sKey;

            // Tabs without their own screen show the Overview placeholder
            var aBuilt = ["monitoring", "risk", "security", "audit", "licenses"];

            this._show("overviewContent", !aBuilt.includes(sKey));
            this._show("monitoringContent", sKey === "monitoring");
            this._show("riskAssessmentContent", sKey === "risk");
            this._show("sodContent", sKey === "security");
            this._show("ReportsContent", sKey === "reports");

            // CHANGED: the "hide sodConflictsContent" lines were REMOVED here -
            // SoD Conflicts details is now a separate page, not a block of this view.

            this._show("auditContent", sKey === "audit");

            // SAP Licenses: show/hide, and load once on first open
            this._show("licensesContent", sKey === "licenses");

            if (sKey === "licenses" && !this._bLicLoaded) {
                this._loadLicenses();
            }

            // Risk Assessment: load once on first open (Go reloads)
            if (sKey === "risk" && !this._bRiskLoaded) {
                this._loadRiskFilterLists();
                this._loadRisk();
            }

            // SAP Security & SoD: load once on first open with the default filters.
            // After that, Go reloads the data with the filters / date range chosen.
            if (sKey === "security" && !this._bSodLoaded) {
                this._loadSodData();
            }
        },

        onMorePress: function (oEvent) {
            var oButton = oEvent.getSource();
            var aVisible = this._getVisibleKeys();

            if (this._oMenu) {
                this._oMenu.destroy();
            }

            this._oMenu = new Menu();

            TABS.filter(function (t) {
                return !aVisible.includes(t.key);
            }).forEach(function (oTab) {
                this._oMenu.addItem(new MenuItem({
                    text: oTab.text,
                    press: this._onMoreItem.bind(this, oTab.key)
                }));
            }.bind(this));

            this._oMenu.openBy(oButton);
        },

        _onMoreItem: function (sKey) {
            this._selectTab(sKey);

            this._sSignature = "";
            this._layoutTabs();
        },

        // SOC By Pravallika
        // ============================================================
        // REPORTS TAB – ROW 3 CHARTS
        // ============================================================

        // Reports by Category (donut)
        _setReportCategoryData: function () {
            this.getView().setModel(new JSONModel({
                items: [
                    { category: "ITGC / Compliance", value: 17 },
                    { category: "Access & SoD",      value: 7  },
                    { category: "License & FUE",     value: 6  },
                    { category: "Remediation",       value: 5  },
                    { category: "Audit",             value: 5  },
                    { category: "Others",            value: 8  }
                ]
            }), "reportCategoryModel");
        },

        _configureReportCategoryChart: function () {
            var oChart = this.byId("rptCategoryChart");
            if (!oChart) { return; }

            oChart.setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                legendGroup: { layout: { position: "bottom" },labelStyle: {fontSize: "5px"}},
                plotArea: {
                    drawingEffect: "normal",
                    colorPalette: ["#0a6ed1", "#4fc3f7", "#2e7d32", "#f9a825", "#8e24aa", "#9aa5b1"],
                    dataLabel: {
                        visible: true,
                        type: "value",
                        showTotal: true      // total (48) in the donut centre
                    }
                }
            });
        },

        // Report Trend (line)
        _setReportTrendData: function () {
            this.getView().setModel(new JSONModel({
                items: [
                    { month: "Jun", value: 28 },
                    { month: "Jul", value: 30 },
                    { month: "Aug", value: 32 },
                    { month: "Sep", value: 34 },
                    { month: "Oct", value: 36 },
                    { month: "Nov", value: 36 }
                ]
            }), "reportTrendModel");
        },

        _configureReportTrendChart: function () {
            var oChart = this.byId("rptTrendChart");
            if (!oChart) { return; }

            oChart.setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "bottom", alignment: "center" } },
                plotArea: {
                    drawingEffect: "normal",
                    colorPalette: ["#0a6ed1"],
                    dataLabel: { visible: true },
                    marker: { visible: true, size: 6 }
                },
                valueAxis: {
                    title: { visible: false },
                    scale: { fixedRange: true, minValue: 0, maxValue: 50 }
                },
                categoryAxis: { title: { visible: false } }
            });
        },

        // Compliance Coverage by Domain (bar)
        _setReportComplianceData: function () {
            // stored as fractions so "0%" format works
            this.getView().setModel(new JSONModel({
                items: [
                    { domain: "Access Management",     value: 0.98 },
                    { domain: "Change Management",     value: 0.96 },
                    { domain: "Segregation of Duties", value: 0.94 },
                    { domain: "IT Operations",         value: 0.97 },
                    { domain: "System Configuration",  value: 0.95 },
                    { domain: "Interfaces & Data",     value: 0.93 }
                ]
            }), "reportComplianceModel");
        },

        _configureReportComplianceChart: function () {
            var oChart = this.byId("rptComplianceChart");
            if (!oChart) { return; }

            oChart.setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    drawingEffect: "normal",
                    colorPalette: ["#0a6ed1"],
                    dataLabel: { visible: true, formatString: "0%" },
                    gap: { groupSpacing: 1.5 }          // thinner bars
                },
                valueAxis: {
                    visible: false,                      // % is already on the labels
                    title: { visible: false },
                    scale: { fixedRange: true, minValue: 0, maxValue: 1 }
                },
                categoryAxis: { title: { visible: false } }
            });
        },
        // Available reports
        _setReportsData: function () {
            var aReports = [
                {
                    id: "RPT001",
                    name: "User with Debugger Access Reports",
                    categoryText: "Access Management",
                    description: "Identifies users having debugger access in SAP systems.",
                    route: "usrdebaccsrep"

                },
                {
                    id: "RPT002",
                    name: "3-Way Match Report",
                    categoryText: "P2P",
                    description: "Displays purchase order, goods receipt and invoice matching details.",
                    route: "threwaymatchrep"
                },
                {
                    id: "RPT003",
                    name: "Duplicate Vendor Tax Numbers",
                    categoryText: "P2P",
                    description: "Identifies vendors with duplicate tax registration numbers to help detect duplicate vendor records and potential vendor master data inconsistencies.",
                    route: "dupVenTaxrep"
                },
                {
                    id: "RPT004",
                    name: "Duplicate Customer Tax Numbers",
                    categoryText: "P2P",
                    description: "Identifies customers sharing duplicate tax registration numbers to detect duplicate customer records, prevent duplicate transactions, and maintain customer master data integrity.",
                    route: "dupCusTaxRep"
                },
                {
                    id: "RPT005",
                    name: "Duplicate Bank Details of Vendor",
                    categoryText: "P2P",
                    description: "Identifies vendors sharing duplicate bank account details to detect potential duplicate vendor records, prevent fraudulent or duplicate payments, and maintain vendor master data integrity.",
                    route: "DupBankVenRep"
                }
            ];

            var oReportsModel = new sap.ui.model.json.JSONModel({
                items: aReports,
                count: aReports.length
            });

            this.getView().setModel(oReportsModel, "reportsModel");
        },
        // Available reports live search
        onReportLiveSearch: function (oEvent) {

            var sQuery = oEvent.getParameter("newValue");

            if (sQuery === undefined) {
                sQuery = oEvent.getParameter("query");
            }

            sQuery = (sQuery || "").trim();

            var oTable = this.byId("rptTable");
            var oBinding = oTable.getBinding("rows");
            var oModel = this.getView().getModel("reportsModel");
            
            // Clear existing filters
            if (!sQuery) {
                oBinding.filter([]);

                var aAllReports = oModel.getProperty("/items");
                oModel.setProperty("/count", aAllReports.length);

                return;
            }

            // Search across report name, category and description
            var Filter = sap.ui.model.Filter;
            var FilterOperator = sap.ui.model.FilterOperator;

            var aFilters = [
                new Filter("name", FilterOperator.Contains, sQuery),
                new Filter("categoryText", FilterOperator.Contains, sQuery),
                new Filter("description", FilterOperator.Contains, sQuery)
            ];

            var oSearchFilter = new Filter({
                filters: aFilters,
                and: false
            });

            // Apply search filter
            oBinding.filter([oSearchFilter]);

            // Update filtered record count
            var iFilteredCount = oBinding.getLength();

            oModel.setProperty("/count", iFilteredCount);
            
        },
        // Navigate to selected report
        onReportOpen: function (oEvent) {

            var oContext = oEvent.getSource().getBindingContext("reportsModel");

            if (!oContext) {
                sap.m.MessageToast.show("Report details not found");
                return;
            }

            var oReport = oContext.getObject();

            var sRoute = oReport.route;

            if (!sRoute) {
                sap.m.MessageToast.show("Navigation route not configured");
                return;
            }

            // Get application router
            var oRouter = this.getOwnerComponent().getRouter();

            // Navigate to the selected report
            oRouter.navTo(sRoute);
        }

    });
});