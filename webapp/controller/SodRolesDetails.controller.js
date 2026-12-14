sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (Controller, Filter, FilterOperator, MessageToast) {
    "use strict";

    return Controller.extend("naxverity.controller.SodRolesDetails", {

        onInit: function () {
            // SmartTable needs the OData model as the default model of this view
            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageToast.show("sodModel not found in manifest.json");
                return;
            }
            this.getView().setModel(oModel);

            this.getOwnerComponent().getRouter()
                .getRoute("RouteSodRolesDetails")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Fired once, after SmartTable has read the $metadata
        onInitialise: function () {
            this._bReady = true;
            this.byId("rolesSmartTable").rebindTable();
        },

        // Every time the page is opened again, reload with the latest filters
        _onRouteMatched: function () {
            if (this._bReady) {
                this.byId("rolesSmartTable").rebindTable();
            }
        },

        // $filter=Ustyp eq '*' and CompanyCode eq '*' and UserStatus eq '*'
        onBeforeRebindTable: function (oEvent) {
            var oBindingParams = oEvent.getParameter("bindingParams");
            var oNav = this.getOwnerComponent().getModel("rolesNav");
            var oData = oNav ? oNav.getData() : {};

            ["Ustyp", "CompanyCode", "UserStatus"].forEach(function (sField) {
                oBindingParams.filters.push(
                    new Filter(sField, FilterOperator.EQ, oData[sField] || "*")
                );
            });
        },

        // "20261119" -> "19.11.2026"
        formatDate: function (v) {
            if (v instanceof Date) {
                v = v.toISOString().slice(0, 10).replaceAll("-", "");
            }
            if (!v || v === "00000000") {
                return "";
            }
            var m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
            return m ? m[3] + "." + m[2] + "." + m[1] : v;
        }
    });
});