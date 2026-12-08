// Returns the first non-empty value of o for the given field names
function pick(o, aNames) {
    for (const sName of aNames) {
        var v = o[sName];
        if (v !== undefined && v !== null && v !== "") {
            return v;
        }
    }
    return "";
}

// New-user status -> ObjectStatus state
function newUserState(sStatus) {
    if (sStatus === "Active") {
        return "Success";
    }
    return sStatus === "Deleted" ? "Error" : "None";
}

// "1,210" / "1210" / 1210 -> 1210
function licToNum(v) {
    var n = Number.parseFloat(
        String(v === undefined || v === null ? "" : v).replaceAll(",", "")
    );
    return Number.isNaN(n) ? 0 : n;
}

// Highest "fue" value of a chart row list
function licMaxFue(aRows) {
    return (aRows || []).reduce(function (a, r) {
        return Math.max(a, r.fue);
    }, 0);
}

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
    "sap/viz/ui5/api/env/Format"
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
    VizFormat
) {
    "use strict";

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

    // FUE text: whole numbers / big values -> "1,210" ; small values -> "3.47"
    function licFmtFue(v) {
        var n = licToNum(v);
        if (Number.isInteger(n) || Math.abs(n) >= 100) {
            return Math.round(n).toLocaleString("en-US");
        }
        return n.toFixed(2);
    }

    // Whole number with thousand separator: 1500 -> "1,500"
    function licFmtInt(v) {
        return Math.round(licToNum(v)).toLocaleString("en-US");
    }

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

    return Controller.extend("project1.controller.View1", {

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
            this.byId("sodNewUsersContent").setVisible(false);
            this.byId("auditContent").setVisible(false);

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

            // EXCEPTIONS MODEL
            this.getView().setModel(new JSONModel({
                items: [],
                total: 0
            }), "sodExcModel");

            // NEW USERS DETAILS MODEL
            this.getView().setModel(new JSONModel({
                items: [],
                count: 0,
                rangeText: ""
            }), "newUsersModel");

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

            clearTimeout(this._iLicHlTimer);
            clearTimeout(this._iLicHlStart);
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

            var aOptDate = this._getUserDateFilters();
            var aDateFilters = this._getSodDateFilters();

            // Seven OData calls
            this._iSodBusy = 7;

            if (oBox) {
                oBox.setBusy(true);
            }

            this._readSod(oModel, oBox);
            this._readRoles(oModel, oBox, aDateFilters);
            this._readHighRisk(oModel, oBox);
            this._readHighRiskUsers(oModel, oBox);
            this._readNewUsers(oModel, oBox, aOptDate);
            this._readRoleChanges(oModel, oBox, aOptDate);

            // Important: pass the same OData model
            this._readExceptions(oBox, oModel);
        },

        _sodDone: function (oBox) {
            this._iSodBusy = Math.max((this._iSodBusy || 1) - 1, 0);

            if (this._iSodBusy === 0 && oBox) {
                oBox.setBusy(false);
            }
        },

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

                    this.getView().getModel("sodTilesModel").setData({
                        totalUsers: iTotal,
                        activeUsers: iAct,
                        activePct: fnPct(iAct, o.ActiveUsersPercentage),
                        dormantUsers: iDor,
                        dormantPct: fnPct(iDor, o.DormantUsersPercentage),
                        terminatedUsers: iTer,
                        terminatedPct: fnPct(iTer, o.DeletedUsersPercentage),
                        sodConflicts: 0,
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

            oModel.read("/RoleChangesCountSet", {
                filters: aFilters,

                success: function (oData) {
                    this._sodDone(oBox);

                    var aRes = oData?.results || [];
                    var o = aRes.length ? aRes[0] : {};

                    console.log("RoleChanges response:", aRes);

                    this.getView().getModel("sodProvModel")
                        .setProperty(
                            "/roleChanges",
                            pickCount(o, ROLECHANGES_COUNT_FIELDS)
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
        // NEW USERS DETAILS (navigate from "New User Requests" row)
        // ------------------------------------------------------------
        onNewUsersPress: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel") ||
                this.getView().getModel("sodModel");

            if (!oModel) {
                MessageToast.show("sodModel not found in manifest.json");
                return;
            }

            // Date range: user selected range, else default range
            var aDateFilters = this._getSodDateFilters();

            var aFilters = [
                new Filter("System", FilterOperator.EQ, this._sodVal("sodSelSystem")),
                new Filter("CompanyCode", FilterOperator.EQ, this._sodVal("sodSelCompany")),
                new Filter("Usertype", FilterOperator.EQ, this._sodVal("sodSelUserType")),
                new Filter("Userstatus", FilterOperator.EQ, this._sodVal("sodSelUserStatus"))
            ].concat(aDateFilters);

            var oRange = this.byId("sodDateRange");
            var oFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy" });

            var oNuModel = this.getView().getModel("newUsersModel");
            oNuModel.setData({
                items: [],
                count: 0,
                rangeText: "Date Range: " +
                    oFmt.format(oRange.getDateValue()) + " – " +
                    oFmt.format(oRange.getSecondDateValue())
            });

            // navigate: hide SoD main, show New Users details
            this.byId("sodContent").setVisible(false);
            var oDetail = this.byId("sodNewUsersContent");
            oDetail.setVisible(true);
            oDetail.setBusy(true);

            oModel.read("/NewUsersDetailsSet", {
                filters: aFilters,

                success: function (oData) {
                    oDetail.setBusy(false);

                    var aRes = oData?.results || [];
                    console.log("NewUsersDetails response:", aRes);

                    var aRows = aRes.map(function (o, i) {
                        var sName = ((o.Firstname || "") + " " + (o.Lastname || "")).trim();
                        var sStatus = o.Userstatus || "";

                        return {
                            no: String(i + 1),
                            userId: o.Userid || "",
                            name: sName,
                            email: o.Emailaddress || "",
                            status: sStatus,
                            state: newUserState(sStatus),
                            userType: o.Usertype || "",
                            department: o.Department || "",
                            createdOn: o.Createdon || "",
                            validFrom: o.Validfrom || "",
                            validTo: o.Validto || "",
                            system: o.System || ""
                        };
                    });

                    oNuModel.setProperty("/items", aRows);
                    oNuModel.setProperty("/count", aRows.length);
                },

                error: function (oErr) {
                    oDetail.setBusy(false);

                    console.error("NewUsersDetails read failed:", oErr);

                    MessageToast.show(
                        "Failed to load New Users (HTTP " +
                        (oErr?.statusCode || "?") + ")"
                    );
                }
            });
        },

        onNewUsersBack: function () {
            this.byId("sodNewUsersContent").setVisible(false);
            this.byId("sodContent").setVisible(true);
        },

        // ============================================================
        // RISK ASSESSMENT
        // ============================================================

        _setupRiskModels: function () {

            this.getView().setModel(new JSONModel({
                items: [
                    { module: "FI/CO", count: 14 },
                    { module: "MM", count: 10 },
                    { module: "SD", count: 8 },
                    { module: "PP", count: 6 },
                    { module: "HCM", count: 5 },
                    { module: "Basis/Security", count: 11 }
                ]
            }), "riskModuleModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { month: "Jun", open: 62, outside: 9 },
                    { month: "Jul", open: 60, outside: 9 },
                    { month: "Aug", open: 58, outside: 8 },
                    { month: "Sep", open: 57, outside: 8 },
                    { month: "Oct", open: 55, outside: 7 },
                    { month: "Nov", open: 54, outside: 6 }
                ]
            }), "riskTrendModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { domain: "SAP Security & Access", count: 14 },
                    { domain: "Change Management", count: 10 },
                    { domain: "IT General Controls (ITGC)", count: 8 },
                    { domain: "Data & Interface Controls", count: 7 },
                    { domain: "Application Controls", count: 6 }
                ]
            }), "riskDomainModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { status: "Open", count: 28 },
                    { status: "In Treatment", count: 12 },
                    { status: "Accepted", count: 4 },
                    { status: "Pending Approval", count: 5 },
                    { status: "Closed (This Period)", count: 5 }
                ]
            }), "riskTreatModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { no: "1", risk: "CR-001 – Privileged SAP access", domain: "Security", residual: "Critical", state: "Error", owner: "SAP Security", due: "27 Oct 2026" },
                    { no: "2", risk: "CR-003 – Active leaver account", domain: "Security", residual: "Critical", state: "Error", owner: "HR / SAP Sec", due: "27 Oct 2026" },
                    { no: "3", risk: "FND-001 – Unapproved prod. changes", domain: "Change", residual: "High", state: "Warning", owner: "Change Mgmt", due: "28 Oct 2026" },
                    { no: "4", risk: "CR-007 – Critical SoD conflict", domain: "SoD", residual: "High", state: "Warning", owner: "GRC Team", due: "30 Oct 2026" },
                    { no: "5", risk: "CR-011 – Sensitive table maintenance", domain: "ITGC", residual: "High", state: "Warning", owner: "IT Operations", due: "04 Nov 2026" }
                ]
            }), "riskTopModel");

            this.getView().setModel(new JSONModel({
                items: [
                    { id: "CR-001", title: "Privileged SAP access (SAP_ALL)", module: "Basis", domain: "Security", inherent: 25, residual: 25, level: "Critical", levelState: "Error", treatment: "Investigate and restrict access", status: "Open", statusState: "Information", owner: "SAP Security", due: "27 Oct 2026" },
                    { id: "CR-002", title: "Production change without approval", module: "Basis", domain: "Change", inherent: 20, residual: 15, level: "High", levelState: "Warning", treatment: "Enforce change control & review", status: "In Treatment", statusState: "Warning", owner: "Change Mgmt", due: "28 Oct 2026" },
                    { id: "CR-003", title: "Active terminated user account", module: "HCM", domain: "Security", inherent: 20, residual: 16, level: "Critical", levelState: "Error", treatment: "Disable account and clean up", status: "Overdue", statusState: "Error", owner: "HR / SAP Sec", due: "27 Oct 2026" },
                    { id: "CR-004", title: "Toxic SoD – Vendor create & pay", module: "FI/CO", domain: "SoD", inherent: 16, residual: 12, level: "High", levelState: "Warning", treatment: "Review SoD and mitigate conflict", status: "In Treatment", statusState: "Warning", owner: "GRC Team", due: "30 Oct 2026" },
                    { id: "CR-005", title: "Unencrypted interface data", module: "SD", domain: "ITGC", inherent: 12, residual: 9, level: "Medium", levelState: "Warning", treatment: "Enable encryption and monitor", status: "Open", statusState: "Information", owner: "IT Operations", due: "04 Nov 2026" }
                ]
            }), "riskRegModel");
        },

        _setupRiskCharts: function () {

            this.byId("riskModuleChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#4fc3f7", "#2e7d32", "#f9a825", "#ef6c00", "#8e24aa"],
                    dataLabel: { visible: true, type: "value" }
                }
            });

            this.byId("riskTrendChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true, isScrollable: false },
                legendGroup: { layout: { position: "bottom" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#2e7d32"],
                    dataLabel: { visible: true, formatString: "#,##0" }
                },
                valueAxis: {
                    title: { visible: false },
                    scale: { fixedRange: true, minValue: 0, maxValue: 80 }
                },
                categoryAxis: { title: { visible: false } }
            });

            this.byId("riskDomainChart").setVizProperties({
                title: { visible: false },
                legend: { visible: false },
                plotArea: {
                    colorPalette: ["#0a6ed1"],
                    dataLabel: { visible: true }
                },
                valueAxis: { title: { visible: false } },
                categoryAxis: { title: { visible: false } }
            });

            this.byId("riskTreatChart").setVizProperties({
                title: { visible: false },
                legend: { visible: true },
                legendGroup: { layout: { position: "right" } },
                plotArea: {
                    colorPalette: ["#0a6ed1", "#f9a825", "#2e7d32", "#8e24aa", "#9aa5b1"],
                    dataLabel: { visible: true, type: "value" }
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

            var oHost = this.byId("_IDGenVBox");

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
            var oHost = this.byId("_IDGenVBox").getDomRef();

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

            // New Users details view always closes when tab changes
            this._show("sodNewUsersContent", false);

            this._show("auditContent", sKey === "audit");

            // SAP Licenses: show/hide, and load once on first open
            this._show("licensesContent", sKey === "licenses");

            if (sKey === "licenses" && !this._bLicLoaded) {
                this._loadLicenses();
            }

            // Backend calls happen only when Go is pressed.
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
        }

    });
});