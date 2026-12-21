sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.userByUserTypeRepDet", {

        onInit: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (oModel) {
                this.byId("SID_userByUserTypeRepDet").setModel(oModel);
            } else {
                MessageBox.error("OData model 'sodModel' is not available.");
            }

            this.getOwnerComponent().getRouter()
                .getRoute("userByUserTypeRepDet")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");

            // Get dynamic UserType from route
            this._sUserType = oArguments.UserType || "";

            console.log("Route User Type:", this._sUserType);

            var oSmartTable = this.byId("SID_userByUserTypeRepDet");

            if (oSmartTable) {
                oSmartTable.setHeader(this._sUserType);
                oSmartTable.rebindTable();
            }
        },

        onSmartTableInit: function (oEvent) {
            var oSmartTable = oEvent.getSource();
            var oTable = oSmartTable.getTable();

            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }
        },

        onBeforeRebindTable: function (oEvent) {
            var oBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("System", FilterOperator.EQ, "*"),
                new Filter("Usertype", FilterOperator.EQ, this._sUserType),
                new Filter("CompanyCode", FilterOperator.EQ, "*"),
                new Filter("Objecttype", FilterOperator.EQ, "S_DEBUG"),
                new Filter("DateFrom", FilterOperator.EQ, "*"),
                new Filter("DateTo", FilterOperator.EQ, "*")
            ];

            var oCombinedFilter = new Filter({
                filters: aFilters,
                and: true
            });

            oBindingParams.filters = oBindingParams.filters || [];
            oBindingParams.filters.push(oCombinedFilter);
        }

    });
});