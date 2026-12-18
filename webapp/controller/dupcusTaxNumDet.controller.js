
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.dupcusTaxNumDet", {

        onInit: function () {

            // Get existing OData model
            var oModel = this.getOwnerComponent().getModel("sodModel");

            // Assign OData model to SmartTable as default model
            if (oModel) {
                this.byId("dupcusTaxNumDet").setModel(oModel);
            } else {
                MessageBox.error("OData model 'sodModel' is not available.");
            }
        },

        // SmartTable initialization
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();
            var oTable = oSmartTable.getTable();
            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }
            // Trigger initial data binding
            oSmartTable.rebindTable();
        },

        // Apply filters before binding the table
        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter(
                    "Detailtype",
                    FilterOperator.EQ,
                    "DUPTAX"
                ),
                new Filter(
                    "Country",
                    FilterOperator.EQ,
                    "*"
                ),
                new Filter(
                    "Taxnumber",
                    FilterOperator.EQ,
                    "*"
                ),
                new Filter(
                    "Region",
                    FilterOperator.EQ,
                    "*"
                )
            ];

            // Combine filters using AND condition
            var oCombinedFilter = new Filter({
                filters: aFilters,
                and: true
            });

            oBindingParams.filters.push(oCombinedFilter);

        }

    });
});
