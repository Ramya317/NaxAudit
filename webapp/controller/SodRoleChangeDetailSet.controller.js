// ===== Role Changes Details page controller - START =====
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast) {
    "use strict";

    var ROUTE = "RouteSodRoleChangeDetailSet";
    var FILTERS = ["CompanyCode", "InclAssign", "DateFrom", "DateTo"];

    return Controller.extend("naxverity.controller.SodRoleChangeDetailSet", {

        onInit: function () {

            this.getView().setModel(new JSONModel({ rangeText: "" }), "roleChangesModel");

            // SmartTable needs the OData model as default model
            this.getView().setModel(this.getOwnerComponent().getModel("sodModel"));

            this.getOwnerComponent()
                .getRouter()
                .getRoute(ROUTE)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {
            this.getOwnerComponent()
                .getRouter()
                .getRoute(ROUTE)
                .detachPatternMatched(this._onMatched, this);
        },

        _onMatched: function () {

            var oNav = this.getOwnerComponent().getModel("roleChangesNav");

            // opened directly (no data from the SoD tab)
            if (!oNav) {
                MessageToast.show("Open Role Changes from the SoD dashboard");
                this.getOwnerComponent().getRouter().navTo("RouteHomePage", {}, true);
                return;
            }

            var o = oNav.getData();

            this.getView().getModel("roleChangesModel").setData({
                rangeText: "Date Range: " + o.DateFrom + " \u2013 " + o.DateTo
            });

            this.byId("roleChangesSmartTable").rebindTable();
        },

        // GET /RoleChangesDetailsSet?$filter=CompanyCode eq '*' and InclAssign eq 'X' and DateFrom eq '..' and DateTo eq '..'
        onBeforeRebindTable: function (oEvent) {

            var oParams = oEvent.getParameter("bindingParams");
            var oModel = this.getOwnerComponent().getModel("roleChangesNav");

            if (!oModel) {
                return;
            }

            var oNav = oModel.getData();

            FILTERS.forEach(function (sKey) {
                oParams.filters.push(new Filter(sKey, FilterOperator.EQ, oNav[sKey]));
            });

            oParams.events = {
                dataReceived: function (oData) {
                    if (!oData.getParameter("data")) {
                        MessageToast.show("Failed to load Role Changes");
                    }
                }
            };
        }
    });
});
// ===== Role Changes Details page controller - END =====