sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (
    Controller,
    Filter,
    FilterOperator,
    MessageBox
) {
    "use strict";

    return Controller.extend("naxverity.controller.cusWithDupTaxRepDet", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            // Set OData model as default model
            this.getView().setModel(oModel);
        },

        // SmartTable Initialisation
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();
            var oTable = oSmartTable.getTable();

            // Disable row selection
            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }

            // Initial binding
            oSmartTable.rebindTable();
        },

        // Apply OData filters before binding
        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "DUPCUST"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            oBindingParams.filters = oBindingParams.filters || [];

            aFilters.forEach(function (oFilter) {
                oBindingParams.filters.push(oFilter);
            });

            console.log("Duplicate Customer Tax Number filters applied.");
        }

    });

});