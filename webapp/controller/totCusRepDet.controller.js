
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.totCusRepDet", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            // Set OData model as the default model for SmartTable
            this.getView().setModel(oModel);
        },

        // SmartTable Initialisation
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();
            var oTable = oSmartTable.getTable();
            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }
            // Trigger initial table binding
            oSmartTable.rebindTable();
        },

        // Apply filters before SmartTable binding
        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "TOTAL"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            // Add filters to SmartTable binding
            oBindingParams.filters = oBindingParams.filters || [];

            aFilters.forEach(function (oFilter) {
                oBindingParams.filters.push(oFilter);
            });

            console.log("Total Customer Details filters applied.");
        }

    });
});
