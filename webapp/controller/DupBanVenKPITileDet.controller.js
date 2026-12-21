sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/routing/History",
    "sap/m/MessageBox"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    History,
    MessageBox
) {
    "use strict";

    return Controller.extend("naxverity.controller.DupBanVenKPITileDet", {

        onInit: function () {
            var oODataModel = this.getOwnerComponent().getModel("sodModel");

            if (!oODataModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            // SmartTable uses the default model for its entitySet.
            this.getView().setModel(oODataModel);

            var oViewModel = new JSONModel({
                pageTitle: "Vendor Bank Details"
            });

            this.getView().setModel(oViewModel, "viewModel");

            this._sSelectedCategory = "";
            this._bSmartTableInitialised = false;

            // Change the route name here if your manifest uses another name.
            var oRoute = this.getOwnerComponent()
                .getRouter()
                .getRoute("DupBanVenKPITileDet");

            if (oRoute) {
                oRoute.attachPatternMatched(
                    this._onRouteMatched,
                    this
                );
            } else {
                MessageBox.error(
                    "Route 'DupBanVenKPITileDet' was not found in manifest.json."
                );
            }
        },

        // Called whenever one of the five KPI tiles navigates to this view.
        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments") || {};

            this._sSelectedCategory = oArguments.Category || "TOTAL";

            if (this._bSmartTableInitialised) {
                this._setTableConfiguration();
            }
        },

        // Called when SmartTable finishes its initialisation.
        onSmartTableInitialise: function () {
            this._bSmartTableInitialised = true;

            var oSmartTable = this.byId("bankDetailsSmartTable");
            var oTable = oSmartTable.getTable();

            // Disable row selection
            if (oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }

            if (this._sSelectedCategory) {
                this._setTableConfiguration();
            }
        },

        // Category-wise page titles and visible OData columns.
        _getCategoryConfiguration: function () {
            return {
                TOTAL: {
                    title: "Total Vendors",
                    columns: [
                        "Vendor",
                        "VendorName",
                        "City"
                    ]
                },

                DUP_VENDOR: {
                    title: "Vendors with Duplicate Bank Details",
                    columns: [
                        "Vendor",
                        "BankCountry",
                        "BankKey",
                        "BankAccount",
                        "VendorName",
                        "BankDetailsType",
                        "City",
                        "BankName",
                        "VendorCount"
                    ]
                },

                DUP_GROUP: {
                    title: "Duplicate Bank Detail Groups",
                    columns: [
                        "BankCountry",
                        "BankKey",
                        "BankAccount",
                        "BankDetailsType",
                        "BankName",
                        "VendorCount"
                    ]
                },

                DUP_RECORD: {
                    title: "Total Duplicate Records",
                    columns: [
                        "Vendor",
                        "BankCountry",
                        "BankKey",
                        "BankAccount",
                        "VendorName",
                        "BankDetailsType",
                        "City",
                        "BankName",
                        "VendorCount"
                    ]
                },

                MAX_VENDOR: {
                    title: "Maximum Vendors Sharing One Bank Detail",
                    columns: [
                        "Vendor",
                        "BankCountry",
                        "BankKey",
                        "BankAccount",
                        "VendorName",
                        "BankDetailsType",
                        "City",
                        "BankName",
                        "VendorCount"
                    ]
                }
            };
        },

        // Apply the title, column visibility and refresh the same SmartTable.
        _setTableConfiguration: function () {
            var sCategory = this._sSelectedCategory;
            var oConfig = this._getCategoryConfiguration()[sCategory];

            if (!oConfig) {
                MessageBox.error("Invalid bank details category: " + sCategory);
                return;
            }

            var oSmartTable = this.byId("bankDetailsSmartTable");
            var oTable = oSmartTable && oSmartTable.getTable();

            if (!oTable) {
                return;
            }

            this.getView().getModel("viewModel")
                .setProperty("/pageTitle", oConfig.title);

            var aColumns = oTable.getColumns();

            // Show only the columns configured for this tile
            aColumns.forEach(function (oColumn) {
                var sProperty = this._getColumnProperty(oColumn);

                if (sProperty) {
                    oColumn.setVisible(oConfig.columns.indexOf(sProperty) !== -1);
                }
            }.bind(this));

            // Safety: never leave the table without a visible column
            var bAnyVisible = aColumns.some(function (oColumn) {
                return oColumn.getVisible();
            });

            if (!bAnyVisible) {
                console.warn("No configured column matched for category:", sCategory,
                    "- check the field names in _getCategoryConfiguration");
                if (aColumns.length) {
                    aColumns[0].setVisible(true);
                }
            }

            // Reload the data with the filter of this tile
            oSmartTable.rebindTable();
        },

        // Read the OData property name from SmartTable column metadata.
        _getColumnProperty: function (oColumn) {
            var aCustomData = oColumn.getCustomData() || [];

            for (var i = 0; i < aCustomData.length; i++) {
                if (aCustomData[i].getKey() === "p13nData") {
                    var vP13nData = aCustomData[i].getValue();

                    if (typeof vP13nData === "string") {
                        try {
                            vP13nData = JSON.parse(vP13nData);
                        } catch (e) {
                            vP13nData = {};
                        }
                    }

                    if (vP13nData) {
                        return vP13nData.leadingProperty ||
                            vP13nData.columnKey ||
                            "";
                    }
                }
            }

            // Fallback for generated table columns.
            return oColumn.getSortProperty() ||
                (oColumn.getFilterProperty &&
                    oColumn.getFilterProperty()) ||
                "";
        },

        // Add the selected category and common wildcard filters.
        onBeforeRebindTable: function (oEvent) {
            var sCategory = this._sSelectedCategory;

            if (!sCategory) {
                return;
            }

            var oBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("Vendor", FilterOperator.EQ, "*"),
                new Filter("BankAccount", FilterOperator.EQ, "*"),
                new Filter("BankKey", FilterOperator.EQ, "*"),
                new Filter("BankCountry", FilterOperator.EQ, "*"),
                new Filter("VendorName", FilterOperator.EQ, "*"),
                new Filter("BankDetailsType", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, sCategory)
            ];

            oBindingParams.filters = oBindingParams.filters || [];

            // AND all seven filters together.
            oBindingParams.filters.push(
                new Filter(aFilters, true)
            );
        },

        onNavBack: function () {
            var oHistory = History.getInstance();
            var sPreviousHash = oHistory.getPreviousHash();

            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                this.getOwnerComponent().getRouter().navTo(
                    "RouteView1",
                    {},
                    true
                );
            }
        }

    });
});