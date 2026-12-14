
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/Column",
    "sap/m/ColumnListItem",
    "sap/m/Text",
    "sap/m/Link",
    "sap/m/ObjectStatus",
    "sap/m/MessageToast"
], function (Controller, ODataModel, Filter, FilterOperator, JSONModel,
             Column, ColumnListItem, Text, Link, ObjectStatus, MessageToast) {
    "use strict";

    var RISK_SERVICE_URL = "/sap/opu/odata/SAP/ZNAX_AUDIT_SRV/";
    var RISK_DETAIL_ENTITY = "/RiskAssessmentDetailSet";

    var HIDDEN_FIELDS = new Set([
        "__metadata", "TileKey", "ItemKey", "Section", "Seq",
        "Period", "User", "UserName"
    ]);

    var FIELD_LABELS = {
        RiskId: "Risk ID",
        LeftTcode: "Left T-code",
        RightTcode: "Right T-code",
        RiskDesc: "Risk Description",
        InherentScore: "Inherent Score",
        ResidualScore: "Residual Score",
        ActiveUsers: "Active Users",
        InactiveUsers: "Inactive Users",
        FullName: "Full Name",
        UserStatus: "User Status",
        LastLogon: "Last Logon",
        LeftRoles: "Left Roles",
        RightRoles: "Right Roles"
    };

    var FIELD_WIDTHS = {
        RiskId: 8,
        LeftTcode: 9,
        RightTcode: 9,
        Module: 7,
        Domain: 14,
        RiskDesc: 30,
        Criticality: 9,
        Impact: 7,
        Likelihood: 9,
        InherentScore: 9,
        ResidualScore: 9,
        Status: 9,
        ActiveUsers: 9,
        InactiveUsers: 10,
        FullName: 14,
        UserStatus: 10,
        LastLogon: 11,
        LeftRoles: 17,
        RightRoles: 17
    };

    function cellText(v) {
        if (v === undefined || v === null) {
            return "";
        }
        if (v instanceof Date) {
            return v.toLocaleDateString();
        }
        return String(v).replace(/^(-?\d+)\.0+$/, "$1").trim();
    }

    function humanize(s) {
        return s.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .replace(/_/g, " ")
            .replace(/\b([a-z])/g, function (c) {
                return c.toUpperCase();
            });
    }

    function levelState(s) {
        s = String(s || "").trim().toLowerCase();

        if (s === "critical") {
            return "Error";
        }
        if (s === "high" || s === "medium") {
            return "Warning";
        }
        if (s === "low") {
            return "Success";
        }
        return "None";
    }

    function makeTableData(aRows) {
        var aKeys = [];

        (aRows || []).forEach(function (o) {
            Object.keys(o).forEach(function (k) {
                var v = o[k];
                var bComplex = v !== null &&
                    typeof v === "object" &&
                    !(v instanceof Date);

                if (!HIDDEN_FIELDS.has(k) &&
                    !bComplex &&
                    aKeys.indexOf(k) < 0) {
                    aKeys.push(k);
                }
            });
        });

        aKeys = aKeys.filter(function (k) {
            return (aRows || []).some(function (o) {
                return cellText(o[k]) !== "";
            });
        });

        var iWidth = 0;

        var aColumns = aKeys.map(function (k) {
            var iRem = FIELD_WIDTHS[k] || 11;
            iWidth += iRem;

            return {
                key: k,
                label: FIELD_LABELS[k] || humanize(k),
                width: iRem + "rem"
            };
        });

        return {
            keys: aKeys,
            columns: aColumns,
            width: iWidth >= 80 ? iWidth + "rem" : "100%",

            rows: (aRows || []).map(function (o) {
                var r = {};

                aKeys.forEach(function (k) {
                    r[k] = cellText(o[k]);

                    if (k === "Criticality") {
                        r[k + "State"] = levelState(r[k]);
                    }
                });

                return r;
            })
        };
    }

    return Controller.extend("naxverity.controller.RiskDetail", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                title: "Risk Assessment Details",
                subtitle: "",
                count: 0,
                rows: []
            }), "riskDetailModel");

            this._oRiskModel = new ODataModel(
                RISK_SERVICE_URL,
                { useBatch: false }
            );

            this.getOwnerComponent().getRouter()
                .getRoute("RouteRiskDetail")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            var oQuery = oEvent.getParameter("arguments")["?query"] || {};

            // Preserve the original dashboard filters for RiskUsers navigation
            this._oRouteQuery = oQuery;

            this._loadRiskDetails(oQuery);
        },

        _loadRiskDetails: function (oQuery) {
            var sTileKey = oQuery.tileKey || "";
            var sItemKey = oQuery.itemKey || "";
            var sPeriod = oQuery.period || "";
            var sUser = oQuery.user || "ALL";

            var oTable = this.byId("riskDetailTable");
            var oContent = this.byId("riskDetailContent");

            var iRequest = this._iRequest =
                (this._iRequest || 0) + 1;

            this._aKeys = [];
            this.byId("riskDetailSearch").setValue();

            oTable.unbindItems();
            oTable.destroyColumns();
            oTable.setNoDataText("Loading...");

            this.getView().getModel("riskDetailModel").setData({
                title: oQuery.title || "Risk Assessment Details",
                subtitle: "Period: " + sPeriod + " | User: " + sUser,
                count: 0,
                rows: []
            });

            oContent.setBusy(true);

            var aFilters = [
                new Filter("TileKey", FilterOperator.EQ, sTileKey)
            ];

            if (sItemKey) {
                aFilters.push(
                    new Filter("ItemKey", FilterOperator.EQ, sItemKey)
                );
            }

            aFilters.push(
                new Filter("Period", FilterOperator.EQ, sPeriod)
            );

            aFilters.push(
                new Filter("UserName", FilterOperator.EQ, sUser)
            );

            this._oRiskModel.read(RISK_DETAIL_ENTITY, {
                filters: aFilters,

                success: function (oData) {
                    if (iRequest !== this._iRequest) {
                        return;
                    }

                    var aRows = (oData && oData.results) || [];

                    aRows.sort(function (a, b) {
                        return (Number(a.Seq) || 0) -
                            (Number(b.Seq) || 0);
                    });

                    oContent.setBusy(false);
                    this._fillRiskDetail(aRows);
                }.bind(this),

                error: function (oError) {
                    if (iRequest !== this._iRequest) {
                        return;
                    }

                    oContent.setBusy(false);

                    oTable.setNoDataText(
                        "Failed to load details (HTTP " +
                        (oError.statusCode || "?") + ")"
                    );

                    MessageToast.show(
                        "Failed to load Risk details (HTTP " +
                        (oError.statusCode || "?") + ")"
                    );
                }.bind(this)
            });
        },

        _fillRiskDetail: function (aRows) {
            var oTable = this.byId("riskDetailTable");
            var oModel = this.getView().getModel("riskDetailModel");

            var oData = makeTableData(aRows);

            this._aKeys = oData.keys;

            oTable.setNoDataText(
                "No detail records returned for this item"
            );

            oTable.setWidth(oData.width);

            oData.columns.forEach(function (c) {
                oTable.addColumn(new Column({
                    width: c.width,
                    header: new Text({
                        text: c.label
                    })
                }));
            });

            oModel.setProperty("/count", oData.rows.length);
            oModel.setProperty("/rows", oData.rows);

            oTable.bindItems({
                path: "riskDetailModel>/rows",

                template: new ColumnListItem({
                    cells: oData.columns.map(function (c) {
                        var sPath =
                            "{riskDetailModel>" + c.key + "}";

                        if (c.key === "Criticality") {
                            return new ObjectStatus({
                                text: sPath,
                                state: "{riskDetailModel>" +
                                    c.key + "State}"
                            });
                        }

                        // Make only the Risk ID column clickable
                        if (c.key === "RiskId") {
                            return new Link({
                                text: sPath,
                                press: this.onRiskIdPress.bind(this)
                            });
                        }

                        return new Text({
                            text: sPath
                        });
                    }, this)
                })
            });
        },

        // Navigate from RiskDetail to RiskUsers
        onRiskIdPress: function (oEvent) {
            var oContext = oEvent.getSource()
                .getBindingContext("riskDetailModel");

            if (!oContext) {
                return;
            }

            var oData = oContext.getObject();
            var oQuery = this._oRouteQuery || {};

            if (!oData.RiskId) {
                MessageToast.show("Risk ID is not available");
                return;
            }

            this.getOwnerComponent().getRouter().navTo(
                "RouteRiskUsers",
                {
                    "?query": {
                        riskId: oData.RiskId,
                        tileKey: oQuery.tileKey || "",
                        itemKey: oQuery.itemKey || "",
                        period: oQuery.period || "",
                        user: oQuery.user || "ALL",
                        title: "Users for Risk " + oData.RiskId
                    }
                }
            );
        },

        onRiskDetailBack: function () {
            this._iRequest = (this._iRequest || 0) + 1;

            this.getOwnerComponent().getRouter().navTo(
                "RouteView1",
                {},
                true
            );
        },

        onRiskDetailSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("newValue");

            if (sQuery === undefined) {
                sQuery = oEvent.getParameter("query");
            }

            var oBinding = this.byId("riskDetailTable")
                .getBinding("items");

            if (!oBinding) {
                return;
            }

            if (!sQuery || !this._aKeys.length) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: this._aKeys.map(function (k) {
                        return new Filter(
                            k,
                            FilterOperator.Contains,
                            sQuery
                        );
                    }),
                    and: false
                })
            ]);
        },

        onRiskDetailUpdated: function () {
            var oBinding = this.byId("riskDetailTable")
                .getBinding("items");

            this.getView().getModel("riskDetailModel")
                .setProperty(
                    "/count",
                    oBinding ? oBinding.getLength() : 0
                );
        }
    });
});
