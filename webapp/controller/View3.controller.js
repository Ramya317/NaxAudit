sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/SegmentedButtonItem",
    "sap/m/Menu",
    "sap/m/MenuItem",
    "sap/ui/core/ResizeHandler",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (
    Controller,
    SegmentedButtonItem,
    Menu,
    MenuItem,
    ResizeHandler,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast
) {
    "use strict";

    var TABS = [
        { key: "overview", text: "Overview" },
        { key: "roles", text: "Roles & Access" },
        { key: "critical", text: "Critical Access" },
        { key: "sod", text: "SoD & Risks" },
        { key: "activity", text: "Activity & History" },
        { key: "itgc", text: "ITGC & Certification" },
        { key: "license", text: "License & FUE" },
        { key: "mitigation", text: "Mitigation & Actions" }
    ];

    // Tab key -> content VBox id in the view (sod is "sodContent1" in the view)
    var CONTENT_IDS = {
        overview: "overviewContent",
        roles: "rolesContent",
        critical: "criticalContent",
        sod: "sodContent1",
        activity: "activityContent",
        itgc: "itgcContent",
        license: "licenseContent",
        mitigation: "mitigationContent"
    };

    // Ids of the tab bar controls in the view
    var TABS_HOST_ID = "_IDGenVBo";
    var TABS_SEGMENT_ID = "mainNavigation1";
    var TABS_MORE_ID = "moreButton1";

    var CLIENT = "100";
    var TAB_PADDING = 48;
    var MORE_WIDTH = 90;
    var DEFAULT_TAB = "roles";
    var TOP_ROWS = 3;
    var AUTH_TOP = 4;

    var TILE_FIELDS = {
        assigned: /assign/i,
        single: /single/i,
        composite: /composite/i,
        sensitive: /sens|tcode|transaction/i,
        critical: /crit|auth/i,
        justification: /justif/i
    };

    var INFO_COLUMNS = {
        col1: [
            "User Type:",
            "Created On:",
            "Valid From:",
            "Valid To:"
        ],
        col2: [
            "Last Logon:",
            "Last Password Change:",
            "Account Owner:",
            "Company Code:"
        ],
        col3: [
            "Current License:",
            "Access Review:",
            "Overall Assurance:"
        ]
    };

    var INFO_FIELDS = {
        col1: [
            "Usertype",
            "Createdon",
            "Validfrom",
            "Validto"
        ],
        col2: [
            "Lastlogon",
            "Lastpassowrdchange",
            "Accountowner",
            "Companycodes"
        ],
        col3: [
            "Currentlicense",
            "Accessreview",
            "Overallassurance"
        ]
    };

    var USER_TYPES = {
        A: "Dialog",
        B: "System",
        C: "Communication",
        S: "Service",
        L: "Reference"
    };

    var COMP_SKIP = [
        "Client",
        "System",
        "Userid",
        "Parentrole"
    ];

    function quote(s) {

        return "'" +
            encodeURIComponent(
                String(s).replace(/'/g, "''")
            ) + "'";
    }

    function cleanValue(v) {

        return (!v || v === "00000000")
            ? ""
            : String(v);
    }

    function toNumber(v) {

        var n = Number(v);

        return isFinite(n) && n >= 0
            ? n
            : 0;
    }

    function isComposite(sType) {

        var sValue = String(sType || "")
            .trim()
            .toUpperCase();

        return sValue === "C" ||
            sValue.indexOf("COMPOSITE") >= 0;
    }

    function isSingle(sType) {

        var sValue = String(sType || "")
            .trim()
            .toUpperCase();

        return sValue === "S" ||
            sValue.indexOf("SINGLE") >= 0;
    }

    function normalizeRoleType(sType) {

        if (isComposite(sType)) {
            return "Composite";
        }

        if (isSingle(sType)) {
            return "Single";
        }

        return sType || "";
    }

    // Risk -> ObjectStatus state

    function riskState(sRisk) {

        var sValue = String(sRisk || "")
            .trim()
            .toUpperCase();

        if (sValue === "CRITICAL" || sValue === "HIGH") {
            return "Error";
        }

        if (sValue === "MEDIUM") {
            return "Warning";
        }

        return "Success";
    }

    function detectKey(o, aPatterns, aSkip, rxExclude) {

        var aKeys = Object.keys(o).filter(function (k) {

            return k !== "__metadata" &&
                aSkip.indexOf(k) < 0 &&
                !(rxExclude && rxExclude.test(k));

        });

        var sFound;

        aPatterns.some(function (rx) {

            sFound = aKeys.filter(function (k) {

                return rx.test(k);

            })[0];

            return !!sFound;
        });

        return sFound;
    }

    function isNumericValue(v) {

        return v !== "" &&
            v !== null &&
            v !== undefined &&
            isFinite(Number(v));
    }

    function parseDistribution(aResults) {

        var oOut = {
            single: null,
            composite: null
        };

        aResults.forEach(function (o) {

            var aKeys = Object.keys(o).filter(function (k) {

                return k !== "__metadata";

            });

            var sSingleKey = aKeys.filter(function (k) {

                return /single/i.test(k) &&
                    !/percent|ratio/i.test(k) &&
                    isNumericValue(o[k]);

            })[0];

            var sCompositeKey = aKeys.filter(function (k) {

                return /composite/i.test(k) &&
                    !/percent|ratio/i.test(k) &&
                    isNumericValue(o[k]);

            })[0];

            if (sSingleKey) {

                oOut.single = toNumber(o[sSingleKey]);
            }

            if (sCompositeKey) {

                oOut.composite = toNumber(o[sCompositeKey]);
            }

            var sTypeKey = aKeys.filter(function (k) {

                return /type|category/i.test(k) &&
                    (
                        isSingle(o[k]) ||
                        isComposite(o[k])
                    );

            })[0];

            var sCountKey = aKeys.filter(function (k) {

                return /count|cnt|total|num|qty|value/i.test(k) &&
                    !/percent|ratio/i.test(k) &&
                    isNumericValue(o[k]);

            })[0];

            if (sTypeKey && sCountKey) {

                if (isComposite(o[sTypeKey])) {

                    oOut.composite =
                        toNumber(o[sCountKey]);

                } else if (isSingle(o[sTypeKey])) {

                    oOut.single =
                        toNumber(o[sCountKey]);

                }
            }

        });

        return oOut;
    }

    function emptyComposition(sMessage) {

        return {
            title: "Role Composition",
            empty: sMessage || "Select a role",
            viewAll: "",
            items: [],
            itemsTop: []
        };
    }

    function emptySensitive(sMessage) {

        return {
            title: "Sensitive Transactions (Top 10)",
            empty: sMessage || "No sensitive transactions",
            viewAll: "",
            items: [],
            itemsTop: []
        };
    }

    function emptyAuthorization() {

        return {
            items: []
        };
    }

    function emptyDistribution() {

        return {
            total: 0,
            items: []
        };
    }

    return Controller.extend("naxverity.controller.View3", {

        onInit: function () {

            this._injectStyles();

            var oModel = new JSONModel({

                roles: [],
                rolesTop: [],
                tiles: {},
                sodTiles: {},
                comp: emptyComposition(),
                sens: emptySensitive(),
                auth: emptyAuthorization(),
                dist: emptyDistribution()

            });

            oModel.setSizeLimit(10000);

            this.getView().setModel(oModel, "v3");

            // ===== SoD & Risks TAB : hard-coded SoD Conflicts data - START =====
            this.getView().setModel(new JSONModel({
                conflicts: [
                    { no: "1", rule: "SOD-FI-001", functions: "AP Creation vs. AP Payment", risk: "High", riskState: "Error", status: "In Progress", statusState: "Information" },
                    { no: "2", rule: "SOD-FI-002", functions: "GL Post vs. GL Approval", risk: "High", riskState: "Error", status: "Open", statusState: "Information" },
                    { no: "3", rule: "SOD-MM-007", functions: "Vendor Master vs. Payment", risk: "Medium", riskState: "Warning", status: "Open", statusState: "Information" }
                ]
            }), "sodRisk");
            // ===== SoD & Risks TAB : hard-coded SoD Conflicts data - END =====

            this._sSelected = DEFAULT_TAB;
            this._iCount = TABS.length;

            this._configureDonut();

            this._configureAuthChart();

            this.getView().addEventDelegate({

                onAfterRendering:
                    this._onViewRendered.bind(this)

            });

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteView3")
                .attachPatternMatched(
                    this._onMatched,
                    this
                );
        },

        // CARD TITLE COLOR, KPI TILE STYLES (separate CSS file avasaram ledu)

        _injectStyles: function () {

            if (document.getElementById("view3-extra-css")) {
                return;
            }

            var oStyle = document.createElement("style");

            oStyle.id = "view3-extra-css";

            oStyle.textContent =
                ".cmCardTitle, .cmCardTitle span { color: #0a6ed1 !important; }" +

                // KPI tiles : ObjectStatus (icon + number) with state colors
                ".cmTileStatus { display: flex; align-items: center; }" +
                ".cmTileStatus .sapMObjStatusIcon { width: auto !important; min-width: 0 !important;" +
                "  margin-right: 0.5rem !important; display: inline-flex; align-items: center; }" +
                ".cmTileStatus .sapMObjStatusIcon .sapUiIcon { font-size: 1.5rem !important; width: auto !important; }" +
                ".cmTileStatus .sapMObjStatusText { font-size: 1.75rem !important; font-weight: 700 !important; line-height: 2rem !important; }";

            document.head.appendChild(oStyle);
        },

        // DONUT : only VizFrame (legend on right with count + %, total in center)

        _configureDonut: function () {

            var oDonut = this.byId("roleDonut");

            oDonut.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: true
                },

                legendGroup: {

                    layout: {
                        position: "right",
                        alignment: "center",
                        maxSizeRatio: 0.55
                    }

                },

                plotArea: {

                    colorPalette: [
                        "#0a6ed1",
                        "#f5c518"
                    ],

                    dataLabel: {
                        visible: true,
                        type: "value",
                        showTotal: true,
                        hideWhenOverlap: true
                    },

                    drawingEffect: "normal",

                    isDonut: true

                },

                interaction: {

                    selectability: {
                        mode: "NONE"
                    }

                }

            });
        },

        // AUTHORIZATION ANALYSIS CHART CONFIGURATION (horizontal full labels)

        _configureAuthChart: function () {

            var oChart = this.byId("authChart");

            oChart.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: false
                },

                plotArea: {

                    colorPalette: [
                        "#0a6ed1"
                    ],

                    dataLabel: {
                        visible: true
                    }

                },

                valueAxis: {

                    title: {
                        visible: false
                    }

                },

                categoryAxis: {

                    title: {
                        visible: false
                    },

                    label: {
                        angle: 0,
                        truncatedLabelRatio: 1
                    }

                },

                interaction: {

                    selectability: {
                        mode: "NONE"
                    }

                }

            });
        },

        onExit: function () {

            if (this._sResizeId) {

                ResizeHandler.deregister(
                    this._sResizeId
                );
            }

            if (this._oMenu) {

                this._oMenu.destroy();
            }

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteView3")
                .detachPatternMatched(
                    this._onMatched,
                    this
                );
        },

        // ROUTE MATCHED

        _onMatched: function (oEvent) {

            var oArgs =
                oEvent.getParameter("arguments");

            var sSystem =
                decodeURIComponent(oArgs.system);

            var sUserId =
                decodeURIComponent(oArgs.userId);

            var oInfo = {};

            Object.keys(INFO_COLUMNS).forEach(
                function (sCol) {

                    oInfo[sCol] =
                        INFO_COLUMNS[sCol].map(
                            function (sLabel) {

                                return {
                                    label: sLabel,
                                    value: ""
                                };

                            }
                        );
                }
            );

            this.getView()
                .getModel("v3")
                .setData({

                    user: {
                        id: sUserId,
                        state: "None"
                    },

                    info: oInfo,

                    tiles: {},

                    sodTiles: {},

                    rolesTitle: "Assigned Roles",

                    rolesViewAll: "",

                    roles: [],

                    rolesTop: [],

                    comp: emptyComposition(),

                    sens: emptySensitive(),

                    auth: emptyAuthorization(),

                    dist: emptyDistribution()

                });

            this._aRoles = [];
            this._oDist = null;
            this._sCompRole = "";
            this._bPickDefault = false;

            this._sCurrent =
                sSystem + "|" + sUserId;

            this._sSystem = sSystem;
            this._sUserId = sUserId;

            // details page nundi back vaste aa tab, lekapothe default (Roles & Access)
            var sStartTab = this._sReturnTab || DEFAULT_TAB;

            this._sReturnTab = null;

            this._selectTab(sStartTab);

            this._sSignature = "";

            this._layoutTabs();

            this._loadUser(sUserId, 0);

            this._loadHeader(
                sSystem,
                sUserId
            );

            // Go press cheyyakunda, View2 nunchi vachina ventane data load
            this._loadTiles(
                sSystem,
                sUserId
            );

            // SoD & Risks TAB : SoD Conflicts tile
            this._loadSodConflicts(
                sSystem,
                sUserId
            );

            this._loadRoles();

            this._loadDistribution();

            this._loadSensitive();

            this._loadAuthorization();
        },

        // COMMON FILTERS

        _buildFilters: function (aExtra) {

            return [

                new Filter(
                    "Client",
                    FilterOperator.EQ,
                    CLIENT
                ),

                new Filter(
                    "System",
                    FilterOperator.EQ,
                    this._sSystem
                ),

                new Filter(
                    "Userid",
                    FilterOperator.EQ,
                    this._sUserId
                )

            ].concat(aExtra || []);
        },

        // KPI TILES

        _loadTiles: function (sSystem, sUserId) {

            var oBox =
                this.byId("roleKpiTiles");

            var sCurrent = this._sCurrent;

            var sPath =
                "/UserRoleOverviewSet(Client=" +
                quote(CLIENT) +
                ",System=" +
                quote(sSystem) +
                ",Userid=" +
                quote(sUserId) +
                ")";

            oBox.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read(sPath, {

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        var oTiles = {};

                        Object.keys(TILE_FIELDS).forEach(
                            function (sTile) {

                                var sKey =
                                    Object.keys(oData)
                                        .filter(function (k) {

                                            return TILE_FIELDS[
                                                sTile
                                            ].test(k);

                                        })[0];

                                oTiles[sTile] = sKey
                                    ? String(oData[sKey])
                                    : "";

                            }
                        );

                        this.getView()
                            .getModel("v3")
                            .setProperty(
                                "/tiles",
                                oTiles
                            );

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        MessageToast.show(
                            "Failed to load role overview (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // SoD & Risks TAB : SoD Conflicts tile
        // GET /SODConflictRoleSet/$count?$filter=Systemid eq 'SHD' and Client eq '100' and Uname eq 'PRAVALLIKA'

        _loadSodConflicts: function (sSystem, sUserId) {

            var oBox =
                this.byId("sodRiskKpiTiles");

            var oModel =
                this.getView().getModel("v3");

            var sCurrent = this._sCurrent;

            oBox.setBusy(true);

            this.getOwnerComponent()
                .getModel("sodModel")
                .read("/SODConflictRoleSet/$count", {

                    filters: [

                        new Filter(
                            "Systemid",
                            FilterOperator.EQ,
                            sSystem
                        ),

                        new Filter(
                            "Client",
                            FilterOperator.EQ,
                            CLIENT
                        ),

                        new Filter(
                            "Uname",
                            FilterOperator.EQ,
                            sUserId
                        )

                    ],

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        console.log(
                            "SODConflictRoleSet/$count:",
                            oData
                        );

                        // $count response plain number vastundi
                        var iCount =
                            parseInt(oData, 10) || 0;

                        // whole object set chestunnam (parent path lekapothe setProperty silent ga fail avutundi)
                        oModel.setProperty(
                            "/sodTiles",
                            {
                                conflicts: String(iCount)
                            }
                        );

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        oModel.setProperty(
                            "/sodTiles",
                            {
                                conflicts: "0"
                            }
                        );

                        MessageToast.show(
                            "Failed to load SoD conflicts (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // SoD Conflicts tile click -> details page (same entity set : SODConflictRoleSet)

        onSodConflictsPress: function () {

            // back vachinappudu ide tab (SoD & Risks) lo undali
            this._sReturnTab = this._sSelected;

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteUserDashboardSodConflictsDetails", {

                    system: this._sSystem,

                    userId: this._sUserId

                });
        },

        // ASSIGNED ROLES

        _loadRoles: function () {

            var oCard =
                this.byId("assignedRolesCard");

            var oModel =
                this.getView().getModel("v3");

            var sCurrent = this._sCurrent;

            oCard.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read("/UserRolesSet", {

                    filters: this._buildFilters(),

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        console.log(
                            "UserRolesSet:",
                            oData.results
                        );

                        var aRoles =
                            (oData.results || []).map(
                                function (r, i) {

                                    return {

                                        no: String(i + 1),

                                        name: r.AgrName,

                                        desc: r.Description,

                                        type:
                                            normalizeRoleType(
                                                r.RoleType
                                            ),

                                        assignedOn:
                                            cleanValue(
                                                r.AssignedOn
                                            ),

                                        status: r.Status,

                                        state:
                                            /^active$/i.test(
                                                r.Status
                                            )
                                                ? "Success"
                                                : "Warning"

                                    };

                                }
                            );

                        this._aRoles = aRoles;

                        this._bPickDefault =
                            aRoles.length > 0;

                        oModel.setProperty(
                            "/rolesTitle",
                            "Assigned Roles (" +
                            aRoles.length + ")"
                        );

                        oModel.setProperty(
                            "/rolesViewAll",
                            aRoles.length
                                ? "View All (" +
                                  aRoles.length +
                                  ") \u2192"
                                : ""
                        );

                        oModel.setProperty(
                            "/roles",
                            aRoles
                        );

                        oModel.setProperty(
                            "/rolesTop",
                            aRoles.slice(0, TOP_ROWS)
                        );

                        this._renderDistribution();

                        if (!aRoles.length) {

                            this._bPickDefault = false;

                            this._sCompRole = "";

                            this.byId("compositionCard")
                                .setBusy(false);

                            oModel.setProperty(
                                "/comp",
                                emptyComposition(
                                    "No roles assigned"
                                )
                            );
                        }

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        MessageToast.show(
                            "Failed to load assigned roles (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // SENSITIVE TRANSACTIONS (same pattern as Assigned Roles : top rows + View All)

        _loadSensitive: function () {

            var oCard =
                this.byId("sensitiveCard");

            var oModel =
                this.getView().getModel("v3");

            var sCurrent = this._sCurrent;

            oCard.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read("/SensitiveTcodesSet", {

                    filters: this._buildFilters(),

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        console.log(
                            "SensitiveTcodesSet:",
                            oData.results
                        );

                        var aItems =
                            (oData.results || []).map(
                                function (r, i) {

                                    return {

                                        no: String(i + 1),

                                        tcode: r.Tcode,

                                        desc: r.Description,

                                        role: r.AgrName,

                                        risk: r.Risk,

                                        state: riskState(r.Risk)

                                    };

                                }
                            );

                        oModel.setProperty(
                            "/sens",
                            {

                                title:
                                    "Sensitive Transactions (Top 10)",

                                empty: "No sensitive transactions",

                                viewAll:
                                    aItems.length
                                        ? "View All (" +
                                          aItems.length +
                                          ") \u2192"
                                        : "",

                                items: aItems,

                                itemsTop:
                                    aItems.slice(0, TOP_ROWS)

                            }
                        );

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        oModel.setProperty(
                            "/sens",
                            emptySensitive(
                                "Could not load sensitive transactions"
                            )
                        );

                        MessageToast.show(
                            "Failed to load sensitive transactions (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // VIEW ALL SENSITIVE TRANSACTIONS

        onViewAllSens: function () {

            this.byId("allSensDialog").open();
        },

        onCloseSensDialog: function () {

            this.byId("allSensDialog").close();
        },

        // AUTHORIZATION ANALYSIS (top objects + Others)

        _loadAuthorization: function () {

            var oCard =
                this.byId("authCard");

            var oModel =
                this.getView().getModel("v3");

            var sCurrent = this._sCurrent;

            oCard.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read("/AuthorizationAnalysisSet", {

                    filters: this._buildFilters(),

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        console.log(
                            "AuthorizationAnalysisSet:",
                            oData.results
                        );

                        var aAll =
                            (oData.results || [])
                                .map(function (r) {

                                    return {

                                        authobject: r.Authobject,

                                        count: toNumber(r.Authcount)

                                    };

                                })
                                .sort(function (a, b) {

                                    return b.count - a.count;

                                });

                        var aItems;

                        if (aAll.length > AUTH_TOP + 1) {

                            aItems = aAll.slice(0, AUTH_TOP);

                            aItems.push({

                                authobject: "Others",

                                count: aAll
                                    .slice(AUTH_TOP)
                                    .reduce(function (n, o) {

                                        return n + o.count;

                                    }, 0)

                            });

                        } else {

                            aItems = aAll;
                        }

                        oModel.setProperty(
                            "/auth",
                            {
                                items: aItems
                            }
                        );

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        oModel.setProperty(
                            "/auth",
                            emptyAuthorization()
                        );

                        MessageToast.show(
                            "Failed to load authorization analysis (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // DEFAULT ROLE SELECTION

        onRolesUpdated: function () {

            if (!this._bPickDefault) {
                return;
            }

            this._bPickDefault = false;

            var aAll = this._aRoles || [];

            if (!aAll.length) {
                return;
            }

            var aTop =
                aAll.slice(0, TOP_ROWS);

            var oRole = aTop.filter(function (r) {

                return isComposite(r.type);

            })[0] || aTop[0];

            this._selectInTop(oRole.name);

            this._loadComposition(
                oRole.name,
                oRole.type
            );
        },

        _selectInTop: function (sName) {

            var oTable =
                this.byId("assignedRolesTable");

            oTable.removeSelections(true);

            oTable.getItems().forEach(
                function (oItem) {

                    var oContext =
                        oItem.getBindingContext("v3");

                    if (
                        oContext &&
                        oContext.getObject().name === sName
                    ) {

                        oTable.setSelectedItem(oItem);
                    }

                }
            );
        },

        // VIEW ALL ASSIGNED ROLES

        onViewAllRoles: function () {

            this.byId("allRolesTable")
                .removeSelections(true);

            this.byId("allRolesDialog").open();
        },

        onCloseRolesDialog: function () {

            this.byId("allRolesDialog").close();
        },

        onAllRoleSelect: function (oEvent) {

            var oItem =
                oEvent.getParameter("listItem");

            if (!oItem) {
                return;
            }

            var oRole = oItem
                .getBindingContext("v3")
                .getObject();

            this.byId("allRolesDialog").close();

            this._selectInTop(oRole.name);

            this._loadComposition(
                oRole.name,
                oRole.type
            );
        },

        // VIEW ALL ROLE COMPOSITION

        onViewAllComp: function () {

            this.byId("allCompDialog").open();
        },

        onCloseCompDialog: function () {

            this.byId("allCompDialog").close();
        },

        // ROLE SELECTION

        onRoleSelect: function (oEvent) {

            var oItem =
                oEvent.getParameter("listItem");

            if (!oItem) {
                return;
            }

            var oRole = oItem
                .getBindingContext("v3")
                .getObject();

            this._loadComposition(
                oRole.name,
                oRole.type
            );
        },

        // ROLE COMPOSITION

        _loadComposition: function (sRole, sType) {

            var oCard =
                this.byId("compositionCard");

            var oModel =
                this.getView().getModel("v3");

            var sCurrent = this._sCurrent;

            this._sCompRole = sRole;

            oModel.setProperty("/comp", {

                title:
                    "Role Composition \u2013 " +
                    sRole +
                    (sType ? " (" + sType + ")" : ""),

                empty: "Loading...",

                viewAll: "",

                items: [],

                itemsTop: []

            });

            if (isSingle(sType)) {

                oCard.setBusy(false);

                oModel.setProperty(
                    "/comp/empty",
                    "No included roles. " +
                    sRole +
                    " has no child roles."
                );

                return;
            }

            oCard.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read("/RoleCompositionSet", {

                    filters: this._buildFilters([

                        new Filter(
                            "Parentrole",
                            FilterOperator.EQ,
                            sRole
                        )

                    ]),

                    success: function (oData) {

                        if (
                            sCurrent !== this._sCurrent ||
                            sRole !== this._sCompRole
                        ) {
                            return;
                        }

                        oCard.setBusy(false);

                        var aResults =
                            oData.results || [];

                        console.log(
                            "RoleCompositionSet:",
                            aResults
                        );

                        var oFirst = aResults[0];

                        var sNameKey;
                        var sDescKey;

                        if (oFirst) {

                            sNameKey = detectKey(
                                oFirst,
                                [
                                    /child.*role/i,
                                    /included.*role/i,
                                    /child|include|sub/i,
                                    /agr/i,
                                    /role/i
                                ],
                                COMP_SKIP,
                                /parent|type|desc|text|status|date/i
                            );

                            sDescKey = detectKey(
                                oFirst,
                                [
                                    /desc/i,
                                    /text/i
                                ],
                                COMP_SKIP.concat(
                                    sNameKey || []
                                )
                            );
                        }

                        if (aResults.length && !sNameKey) {

                            oModel.setProperty(
                                "/comp/empty",
                                "Role composition field mapping not found"
                            );

                            console.warn(
                                "Check composition response:",
                                oFirst
                            );

                            return;
                        }

                        var aItems =
                            aResults.map(
                                function (r, i) {

                                    return {

                                        no: String(i + 1),

                                        role: sNameKey
                                            ? r[sNameKey]
                                            : "",

                                        desc: sDescKey
                                            ? r[sDescKey]
                                            : ""

                                    };

                                }
                            );

                        oModel.setProperty(
                            "/comp/empty",
                            "No included roles found for " +
                            sRole
                        );

                        oModel.setProperty(
                            "/comp/viewAll",
                            aItems.length
                                ? "View All (" +
                                  aItems.length +
                                  ") \u2192"
                                : ""
                        );

                        oModel.setProperty(
                            "/comp/items",
                            aItems
                        );

                        oModel.setProperty(
                            "/comp/itemsTop",
                            aItems.slice(0, TOP_ROWS)
                        );

                    }.bind(this),

                    error: function (oErr) {

                        if (
                            sCurrent !== this._sCurrent ||
                            sRole !== this._sCompRole
                        ) {
                            return;
                        }

                        oCard.setBusy(false);

                        var sMsg = "";

                        try {

                            sMsg = JSON.parse(
                                oErr.responseText
                            ).error.message.value;

                        } catch (e) {

                            sMsg = "";
                        }

                        if (/no child|no included/i.test(sMsg)) {

                            oModel.setProperty(
                                "/comp/empty",
                                "No included roles. " +
                                sRole +
                                " has no child roles."
                            );

                        } else {

                            oModel.setProperty(
                                "/comp/empty",
                                "Could not load composition for " +
                                sRole +
                                " (HTTP " +
                                oErr.statusCode +
                                ")" +
                                (sMsg ? ": " + sMsg : "")
                            );
                        }

                    }.bind(this)

                });
        },

        // ROLE TYPE DISTRIBUTION

        _loadDistribution: function () {

            var oCard =
                this.byId("distributionCard");

            var sCurrent = this._sCurrent;

            oCard.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read("/RoleDistributionSet", {

                    filters: this._buildFilters(),

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        console.log(
                            "RoleDistributionSet:",
                            oData.results
                        );

                        this._oDist =
                            parseDistribution(
                                oData.results || []
                            );

                        console.log(
                            "Parsed Role Distribution:",
                            this._oDist
                        );

                        this._renderDistribution();

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oCard.setBusy(false);

                        this._oDist = null;

                        this._renderDistribution();

                        MessageToast.show(
                            "Role distribution service failed. " +
                            "Showing available assigned-role counts."
                        );

                        console.error(
                            "RoleDistributionSet:",
                            oErr
                        );

                    }.bind(this)

                });
        },

        // DONUT CHART DATA (legend text = "Single Role 13 (100%)")

        _renderDistribution: function () {

            var iSingleFromRoles = 0;

            var iCompositeFromRoles = 0;

            (this._aRoles || []).forEach(
                function (r) {

                    if (isComposite(r.type)) {

                        iCompositeFromRoles++;

                    } else if (isSingle(r.type)) {

                        iSingleFromRoles++;
                    }

                }
            );

            var oDist = this._oDist || {};

            var iSingle =
                oDist.single !== null &&
                oDist.single !== undefined
                    ? toNumber(oDist.single)
                    : iSingleFromRoles;

            var iComposite =
                oDist.composite !== null &&
                oDist.composite !== undefined
                    ? toNumber(oDist.composite)
                    : iCompositeFromRoles;

            var iTotal =
                iSingle + iComposite;

            var iSinglePercent = iTotal
                ? Math.round(
                    iSingle / iTotal * 100
                )
                : 0;

            var iCompositePercent = iTotal
                ? 100 - iSinglePercent
                : 0;

            var aItems = [

                {
                    type:
                        "Single Role " +
                        iSingle +
                        " (" +
                        iSinglePercent +
                        "%)",
                    count: iSingle
                },

                {
                    type:
                        "Composite Role " +
                        iComposite +
                        " (" +
                        iCompositePercent +
                        "%)",
                    count: iComposite
                }

            ];

            this.getView()
                .getModel("v3")
                .setProperty("/dist", {

                    total: iTotal,

                    items: aItems

                });
        },

        // USER HEADER DETAILS

        _loadHeader: function (sSystem, sUserId) {

            var oBox =
                this.byId("userInformationRow");

            var sCurrent = this._sCurrent;

            var sPath =
                "/UserHeaderSet(Client=" +
                quote(CLIENT) +
                ",System=" +
                quote(sSystem) +
                ",Userid=" +
                quote(sUserId) +
                ")";

            oBox.setBusy(true);

            this.getOwnerComponent()
                .getModel("userRoleModel")
                .read(sPath, {

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        var oInfo = {};

                        Object.keys(INFO_COLUMNS).forEach(
                            function (sCol) {

                                oInfo[sCol] =
                                    INFO_COLUMNS[sCol].map(
                                        function (sLabel, i) {

                                            var sField =
                                                INFO_FIELDS[
                                                    sCol
                                                ][i];

                                            var sVal =
                                                oData[sField] ||
                                                "";

                                            if (
                                                sField === "Usertype" &&
                                                sVal
                                            ) {

                                                sVal =
                                                    (
                                                        USER_TYPES[sVal] ||
                                                        sVal
                                                    ) +
                                                    " (" +
                                                    sVal +
                                                    ")";

                                            }

                                            if (sVal === "00000000") {

                                                sVal = "";
                                            }

                                            return {
                                                label: sLabel,
                                                value: sVal
                                            };

                                        }
                                    );

                            }
                        );

                        this.getView()
                            .getModel("v3")
                            .setProperty(
                                "/info",
                                oInfo
                            );

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        oBox.setBusy(false);

                        MessageToast.show(
                            "Failed to load user header (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // USER PROFILE DETAILS

        _loadUser: function (sUserId, iIdx) {

            var sCategory = [
                "TOTAL",
                "DELETED"
            ][iIdx];

            var sCurrent = this._sCurrent;

            if (!sCategory) {
                return;
            }

            this.getOwnerComponent()
                .getModel("sodModel")
                .read("/UserDetailSet", {

                    filters: [

                        new Filter(
                            "Category",
                            FilterOperator.EQ,
                            sCategory
                        ),

                        new Filter(
                            "Usertype",
                            FilterOperator.EQ,
                            "*"
                        ),

                        new Filter(
                            "CompanyCode",
                            FilterOperator.EQ,
                            "*"
                        )

                    ],

                    success: function (oData) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        var o =
                            (oData.results || [])
                                .filter(function (r) {

                                    return r.Bname === sUserId;

                                })[0];

                        if (!o) {

                            this._loadUser(
                                sUserId,
                                iIdx + 1
                            );

                            return;
                        }

                        this.getView()
                            .getModel("v3")
                            .setProperty("/user", {

                                id: o.Bname,

                                name: (
                                    (o.Firstname || "") +
                                    " " +
                                    (o.Lastname || "")
                                ).trim(),

                                department: o.Department,

                                status: o.UserStatus,

                                state:
                                    /^active$/i.test(
                                        o.UserStatus
                                    )
                                        ? "Success"
                                        : "Warning"

                            });

                    }.bind(this),

                    error: function (oErr) {

                        if (sCurrent !== this._sCurrent) {
                            return;
                        }

                        MessageToast.show(
                            "Failed to load user (HTTP " +
                            oErr.statusCode + ")"
                        );

                    }.bind(this)

                });
        },

        // RESPONSIVE TABS

        _onViewRendered: function () {

            if (this._sResizeId) {
                return;
            }

            this._sResizeId =
                ResizeHandler.register(

                    this.byId(TABS_HOST_ID),

                    function () {

                        this._sSignature = "";

                        this._layoutTabs();

                    }.bind(this)

                );

            this._layoutTabs();
        },

        _measure: function (sText) {

            return (sText.length * 8) +
                TAB_PADDING;
        },

        _getVisibleTabs: function () {

            var aVisible =
                TABS.slice(0, this._iCount);

            var oSel = TABS.filter(function (t) {

                return t.key === this._sSelected;

            }.bind(this))[0];

            if (
                oSel &&
                aVisible.indexOf(oSel) < 0
            ) {

                aVisible[aVisible.length - 1] =
                    oSel;
            }

            return aVisible;
        },

        _layoutTabs: function () {

            var oHost =
                this.byId(TABS_HOST_ID)
                    .getDomRef();

            if (!oHost || !oHost.clientWidth) {
                return;
            }

            var iAvail = oHost.clientWidth;

            var iSum = 0;

            var iTotal = TABS.reduce(
                function (n, t) {

                    return n +
                        this._measure(t.text);

                }.bind(this),
                0
            );

            this._iCount = TABS.length;

            if (iTotal > iAvail) {

                this._iCount = Math.max(

                    2,

                    TABS.filter(function (t) {

                        iSum += this._measure(t.text);

                        return iSum <=
                            iAvail - MORE_WIDTH;

                    }.bind(this)).length

                );
            }

            var aVisible =
                this._getVisibleTabs();

            var bMore =
                aVisible.length < TABS.length;

            var iNatural =
                aVisible.reduce(
                    function (n, t) {

                        return n +
                            this._measure(t.text);

                    }.bind(this),
                    0
                );

            var fScale = (
                iAvail -
                (bMore ? MORE_WIDTH : 0)
            ) / iNatural;

            var oSeg =
                this.byId(TABS_SEGMENT_ID);

            var sSignature =
                iAvail + "|" +
                this._sSelected + "|" +
                this._iCount;

            if (this._sSignature === sSignature) {
                return;
            }

            this._sSignature = sSignature;

            oSeg.destroyItems();

            aVisible.forEach(function (t) {

                oSeg.addItem(

                    new SegmentedButtonItem({

                        key: t.key,

                        text: t.text,

                        tooltip: t.text,

                        width: Math.max(
                            1,
                            Math.floor(
                                this._measure(t.text) *
                                fScale
                            )
                        ) + "px"

                    })

                );

            }.bind(this));

            oSeg.setSelectedKey(
                this._sSelected
            );

            this.byId(TABS_MORE_ID)
                .setVisible(bMore);
        },

        onTabChange: function (oEvent) {

            this._selectTab(
                oEvent.getParameter("item")
                    .getKey()
            );

            this._layoutTabs();
        },

        _selectTab: function (sKey) {

            this._sSelected = sKey;

            TABS.forEach(function (t) {

                var oContent =
                    this.byId(CONTENT_IDS[t.key]);

                if (oContent) {

                    oContent.setVisible(t.key === sKey);
                }

                if (t.key === sKey) {

                    this.getView()
                        .getModel("v3")
                        .setProperty(
                            "/pageTitle",
                            "User Access 360\u00b0 \u2013 " +
                            t.text
                        );
                }

            }.bind(this));
        },

        onMorePress: function (oEvent) {

            var aVisible =
                this._getVisibleTabs();

            if (this._oMenu) {
                this._oMenu.destroy();
            }

            this._oMenu = new Menu();

            TABS.filter(function (t) {

                return aVisible.indexOf(t) < 0;

            }).forEach(function (t) {

                this._oMenu.addItem(

                    new MenuItem({

                        text: t.text,

                        press: function () {

                            this._selectTab(t.key);

                            this._layoutTabs();

                        }.bind(this)

                    })

                );

            }.bind(this));

            this._oMenu.openBy(
                oEvent.getSource()
            );
        }

    });

});