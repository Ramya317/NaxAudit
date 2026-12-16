
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.top5DupTaxNumDet", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            this.getView().setModel(oModel);

            this._sTaxNumber = "";

            this.getOwnerComponent()
                .getRouter()
                .getRoute("top5DupTaxNumDet")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Receive selected Tax Number from routing
        _onRouteMatched: function (oEvent) {

            var sTaxNumber = oEvent.getParameter("arguments").TaxNum;

            this._sTaxNumber = decodeURIComponent(sTaxNumber || "");

            console.log("Selected Tax Number:", this._sTaxNumber);

            // Rebind SmartTable after receiving the Tax Number
            var oSmartTable = this.byId("_IDGenSmartTable6");

            if (oSmartTable) {
                oSmartTable.rebindTable();
            }
        },

        // SmartTable initialization
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            var oTable = oSmartTable.getTable();

            // Disable row selection
            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }

            // Bind only after receiving the routing parameter
            if (this._sTaxNumber) {
                oSmartTable.rebindTable();
            }
        },

        // Apply OData filters before SmartTable binding
        onBeforeRebindTable: function (oEvent) {

            var mBindingParams = oEvent.getParameter("bindingParams");

            mBindingParams.filters = mBindingParams.filters || [];

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, this._sTaxNumber),
                new Filter("Region", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, "DETAILS")
            ];

            aFilters.forEach(function (oFilter) {
                mBindingParams.filters.push(oFilter);
            });

            console.log("Top 5 Tax Number Detail Filters:", mBindingParams.filters);
        }

    });
});
