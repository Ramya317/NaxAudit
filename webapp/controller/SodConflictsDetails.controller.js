sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast
) {
    "use strict";

    // SoD Conflicts details: ZAPI_NAX_AUDIT_SRV / SodConflictdataSet
    // GET /SodConflictdataSet?$filter=Sysid eq 'SHD'&$format=json
    var CONFLICTS = {
        route: "RouteSodConflictsDetails",
        homeRoute: "RouteHomePage",

        // models set on the component
        model: "sodModel",
        nav: "conflictsNav",

        entitySet: "/SodConflictdataSet",

        // filter property (backend) = key in the conflictsNav model
        filters: [
            { path: "Sysid", navKey: "System" }
        ],

        // backend property names
        fields: {
            system: "Sysid",
            riskId: "RiskId",
            riskDesc: "RiskDesc",
            module: "ModuleName",
            leftTcode: "LeftTcode",
            leftDesc: "LeftTcodeDesc",
            rightTcode: "RightTcode",
            rightDesc: "RightTcodeDesc",
            criticality: "Criticality",
            area: "ProcessingArea"
        },

        // Backend criticality code -> display text + ObjectStatus state
        criticality: {
            "C": { text: "Critical", state: "Error" },
            "H": { text: "High", state: "Warning" },
            "M": { text: "Medium", state: "Warning" },
            "L": { text: "Low", state: "Success" }
        }
    };

    return Controller.extend("project1.controller.SodConflictsDetails", {

        onInit: function () {

            this.getView().setModel(new JSONModel({
                items: [],
                count: 0,
                subtitle: ""
            }), "conflictsModel");

            this.getOwnerComponent()
                .getRouter()
                .getRoute(CONFLICTS.route)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute(CONFLICTS.route)
                .detachPatternMatched(this._onMatched, this);
        },

        // Route matched: data comes from the SoD dashboard through the conflictsNav model
        _onMatched: function () {

            var oComponent = this.getOwnerComponent();
            var oNav = oComponent.getModel(CONFLICTS.nav);
            var oModel = oComponent.getModel(CONFLICTS.model);

            // opened directly (no data from the dashboard)
            if (!oNav || !oModel) {
                MessageToast.show("Open SoD Conflicts from the SoD dashboard");
                this._goHome();
                return;
            }

            var oNavData = oNav.getData();

            this.getView().getModel("conflictsModel").setData({
                items: [],
                count: 0,
                subtitle: "System: " + oNavData.System
            });

            this._readConflicts(oModel, this._getFilters(oNavData));
        },

        // CONFLICTS.filters -> OData filters
        _getFilters: function (oNavData) {

            return CONFLICTS.filters.map(function (f) {
                return new Filter(f.path, FilterOperator.EQ, oNavData[f.navKey]);
            });
        },

        // Backend row -> table row
        _mapConflict: function (o, i) {

            var F = CONFLICTS.fields;
            var sCode = String(o[F.criticality] || "").trim();
            var oCrit = CONFLICTS.criticality[sCode.toUpperCase()] ||
                { text: sCode, state: "None" };

            return {
                no: String(i + 1),
                riskId: o[F.riskId] || "",
                riskDesc: o[F.riskDesc] || "",
                module: o[F.module] || "",
                leftTcode: o[F.leftTcode] || "",
                leftDesc: o[F.leftDesc] || "",
                rightTcode: o[F.rightTcode] || "",
                rightDesc: o[F.rightDesc] || "",
                criticality: oCrit.text,
                state: oCrit.state,
                area: o[F.area] || "",
                system: o[F.system] || ""
            };
        },

        // GET /SodConflictdataSet?$filter=Sysid eq '<System>'
        _readConflicts: function (oModel, aFilters) {

            var oBox = this.byId("sodConflictsContent");
            var oCm = this.getView().getModel("conflictsModel");

            oBox.setBusy(true);

            oModel.read(CONFLICTS.entitySet, {

                filters: aFilters,

                success: function (oResult) {

                    oBox.setBusy(false);

                    var aRows = ((oResult && oResult.results) || [])
                        .map(this._mapConflict.bind(this));

                    // JSONModel shows 100 rows by default
                    oCm.setSizeLimit(Math.max(100, aRows.length));

                    oCm.setProperty("/items", aRows);
                    oCm.setProperty("/count", aRows.length);
                }.bind(this),

                error: function (oErr) {

                    oBox.setBusy(false);

                    console.error("SodConflictdataSet read failed:", oErr);

                    MessageToast.show(
                        "Failed to load SoD Conflicts (HTTP " +
                        ((oErr && oErr.statusCode) || "?") + ")"
                    );
                }
            });
        },

        // Only used when the page is opened without dashboard data
        _goHome: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo(CONFLICTS.homeRoute, {}, true);
        }

    });

}); 