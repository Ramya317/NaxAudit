
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.dupTaxNumDet", {

        onInit: function () {

            // Get OData model
            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            // Set OData model as default model
            this.getView().setModel(oModel);
        },

        // SmartTable initialization
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            var oTable = oSmartTable.getTable();

            // Disable row selection
            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }

            // Trigger SmartTable binding
            oSmartTable.rebindTable();
        },

        // Apply OData filters before binding
        onBeforeRebindTable: function (oEvent) {

            var mBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, "*"),
                new Filter("Region", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, "DUP_TAX")
            ];

            mBindingParams.filters = mBindingParams.filters || [];

            aFilters.forEach(function (oFilter) {
                mBindingParams.filters.push(oFilter);
            });

            console.log("Duplicate Tax Number Filters:", mBindingParams.filters);
        }

    });
});
