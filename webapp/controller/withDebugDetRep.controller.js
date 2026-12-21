
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.withDebugDetRep", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (oModel) {
                this.byId("ID_withDebugDetRep").setModel(oModel);
            } else {
                MessageBox.error("OData model 'sodModel' is not available.");
            }

            this.getOwnerComponent().getRouter()
                .getRoute("withDebugDetRep")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");
            var sRouteCategory = oArguments.Category || "";

            var oCategoryMap = {
                "Users with Debug(Active)": "WITH_DEBUG",
                "Users without Debug": "WITHOUT_DEBUG",
                "Users with Debug(Inactive, Locked)": "OTHER_DEBUG"
            };

            var oCategoryTitleMap = {
                "WITH_DEBUG": "Users with Debug (Active)",
                "WITHOUT_DEBUG": "Users without Debug",
                "OTHER_DEBUG": "Users with Debug (Inactive, Locked)"
            };

            // Backend category for OData filter
            this._sCategory = oCategoryMap[sRouteCategory] || sRouteCategory;

            // Display title for SmartTable
            var sHeader = oCategoryTitleMap[this._sCategory] || sRouteCategory;

            var oSmartTable = this.byId("ID_withDebugDetRep");

            if (oSmartTable) {
                oSmartTable.setHeader(sHeader);
                oSmartTable.rebindTable();
            }

            console.log("Route Category:", sRouteCategory);
            console.log("OData Category:", this._sCategory);
            console.log("Table Header:", sHeader);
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
                new Filter("DateFrom", FilterOperator.EQ, " "),
                new Filter("DateTo", FilterOperator.EQ, " "),
                new Filter("CompanyCode", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, this._sCategory)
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
